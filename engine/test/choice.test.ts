import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { asPack, merge, recommend, type Context, type Facts } from "../src/index.ts";
import { action, at, context, facts, NOW, objective, pack, progress } from "./helpers.ts";

/** Ouvert de 19:05 à 19:40 ; il est 18:58. */
const SOON = { lead: [{ open: false, minutes: 20 }], pattern: [{ open: false, minutes: 45 }, { open: true, minutes: 35 }, { open: false, minutes: 40 }] };
/** Ouvert de 18:45 à 19:00. */
const OPEN = { lead: [], pattern: [{ open: false, minutes: 45 }, { open: true, minutes: 15 }, { open: false, minutes: 60 }] };
/** Ouvert de 19:30 à 19:40. */
const LATER = { lead: [], pattern: [{ open: false, minutes: 90 }, { open: true, minutes: 10 }, { open: false, minutes: 20 }] };
/** Déclenchement inconnu. */
const VARIABLE = null;

/**
 * Deux cartes, un méta chacune. Le méta B est plus près de son achèvement :
 * A demande 3 sous-succès sur a1–a4, B un seul.
 */
function world(events: Record<string, typeof SOON | null> = {}, over: Record<string, object> = {}) {
  const ids = ["a1", "a2", "a3", "a4", "b1", "b2"];
  return pack({
    locations: { A: { map: 1 }, B: { map: 2 } },
    events: Object.fromEntries(Object.entries(events).map(([k, cycle]) => [k, { location: "A", availability: cycle ? "RECURRING" : "VARIABLE", ...(cycle ? { cycle } : {}) }])),
    objectives: {
      goal: objective(2, { members: ["A", "B"], completion: "EQUIVALENT" }),
      A: objective(3, { members: ["a1", "a2", "a3", "a4"], completion: "EQUIVALENT" }),
      B: objective(1, { members: ["b1", "b2"], completion: "EQUIVALENT" }),
      ...Object.fromEntries(ids.map((i) => [i, objective(1)])),
    },
    actions: Object.fromEntries(ids.map((i) => [i, action([i], { location: i[0] === "a" ? "A" : "B", ...(i in events ? { event: i } : {}), ...over[i] })])),
  });
}

const choice = (p = world(), c: Partial<Context> = {}, f: Facts = facts()) => {
  const r = recommend(p, f, context(c));
  return {
    next: r.next && [r.next.state.action, r.next.because], nearby: r.nearby.map((s) => s.action),
    others: r.alternatives.map((x) => [x.state.action, x.because]), upcoming: r.upcoming, question: r.question,
  };
};
const A = { place: "map:1" }, B = { place: "map:2" };

describe("lieu", () => {
  test("rester sur place, puis aller au méta le plus proche d'être achevé", () => {
    assert.deepEqual(choice(world(), A), { next: ["a1", "SAME_PLACE"], nearby: ["a2", "a3", "a4"], others: [["b1", "NEAREST_META"]], upcoming: null, question: null });
    assert.deepEqual(choice().next, ["b1", "NEAREST_META"]);
    assert.deepEqual(choice(world(), { place: "map:9" }).next, ["b1", "NEAREST_META"]);
  });
  test("le progrès réel compte", () => {
    const f = facts({ reading: { at: 0, progress: { A: progress(2), a1: progress(1, true), a2: progress(1, true) } } });
    // À égalité (un restant), le lieu qui offre le plus, puis l'identifiant.
    assert.deepEqual(choice(world(), {}, f).next, ["a3", "NEAREST_META"]);
  });
  test("sans lieu sur la carte : le méta tient lieu de lieu", () => {
    const p = world({}, { a1: { location: undefined } });
    assert.deepEqual(choice(p, { place: "objective:A" }).next, ["a1", "SAME_PLACE"]);
  });
  test("plus rien à faire", () => {
    assert.deepEqual(choice(world(), { active: [] }), { next: null, nearby: [], others: [], upcoming: null, question: null });
  });
});

describe("événements", () => {
  test("du lieu courant : passe devant", () => {
    const r = choice(world({ a4: SOON }), A);
    assert.deepEqual([r.next, r.nearby], [["a4", "EVENT_SOON"], ["a1", "a2", "a3"]]);
    assert.deepEqual(choice(world({ a4: OPEN }), A).next, ["a4", "EVENT_OPEN"]);
  });
  test("d'un autre lieu : seulement en alternative", () => {
    const r = choice(world({ a4: SOON }), B);
    assert.deepEqual([r.next, r.others], [["b1", "SAME_PLACE"], [["a4", "EVENT_SOON"]]]);
  });
  test("décide du lieu quand il faut en changer, s'il est ouvert ou va ouvrir", () => {
    assert.deepEqual(choice(world({ a4: SOON })).next, ["a4", "EVENT_SOON"]);
    assert.deepEqual(choice(world({ a4: OPEN })).next, ["a4", "EVENT_OPEN"]);
  });
  test("celui qui ferme le premier d'abord", () => assert.deepEqual(choice(world({ a3: SOON, a4: OPEN }), A).next, ["a4", "EVENT_OPEN"]));
  test("l'avance se règle", () => {
    assert.equal(choice(world({ a4: LATER }), A).next?.[0], "a1");
    assert.deepEqual(choice(world({ a4: LATER }), { ...A, leadMinutes: 40 }).next, ["a4", "EVENT_SOON"]);
  });
  describe("ne presse que s'il est irremplaçable (D69)", () => {
    const also = (o: string) => ({ contributes: ["a1", o].map((x) => ({ objective: x, amount: 1 })) });
    const same = { contributes: [{ objective: "a1", amount: 1 }] };
    test("un équivalent sans horaire suffit", () => {
      const p = world({ a4: SOON }, { a4: same });
      assert.deepEqual(choice(p, A).next, ["a1", "SAME_PLACE"]);
      assert.ok(choice(p, B).others.every(([, why]) => why !== "EVENT_SOON"));
      const ignored = recommend(p, facts(), context(A)).discarded.find((d) => d.action === "a4");
      assert.equal(ignored?.reasons[0]?.code, "EVENT_CLOSED");
    });
    test("en cours, il reste une action comme les autres", () => {
      assert.deepEqual(choice(world({ a4: OPEN }, { a4: same }), A).next, ["a1", "SAME_PLACE"]);
    });
    test("un seul objectif irremplaçable suffit à presser", () => {
      assert.deepEqual(choice(world({ a4: SOON }, { a4: also("a4") }), A).next, ["a4", "EVENT_SOON"]);
    });
    test("un équivalent refusé, bloqué ou lui aussi à horaire ne compte pas", () => {
      const only = (events: Record<string, typeof SOON>, over = {}, refusals: string[] = []) =>
        choice(world({ a4: SOON, ...events }, { a4: same, ...over }), { ...A, refusals: refusals.map((x) => ({ action: x, until: null })) }).next;
      assert.deepEqual(only({}, {}, ["a1"]), ["a4", "EVENT_SOON"]);
      assert.deepEqual(only({}, { a1: { conditions: "unlock:door" } }), ["a4", "EVENT_SOON"]);
      assert.equal(only({ a1: LATER })?.[0], "a4");
    });
    test("chaque élément compte séparément", () => {
      const part = (index: number) => ({ contributes: [{ objective: "a4", amount: 1, element: { index } }] });
      assert.deepEqual(choice(world({ a4: SOON }, { a4: part(0), a3: part(1) }), A).next, ["a4", "EVENT_SOON"]);
      assert.equal(choice(world({ a4: SOON }, { a4: part(0), a3: part(0) }), A).next?.[0] === "a4", false);
    });
  });
  test("jamais proposé si un accès est inconnu", () => {
    const p = world({ a4: SOON }, { a4: { conditions: "unlock:door" } });
    assert.equal(choice(p, A).next?.[0], "a1");
  });
  test("prochain retour annoncé", () => {
    const only = pack({ events: { e: { location: "A", availability: "RECURRING", cycle: LATER } }, locations: { A: { map: 1 } }, actions: { act: action(["goal"], { event: "e" }) } });
    const r = choice(only, A);
    assert.deepEqual([r.next, r.upcoming], [null, { action: "act", from: at("2026-12-11T19:30") }]);
  });
});

describe("ordre dans un lieu", () => {
  test("certain avant incertain", () => assert.equal(choice(world({ a1: VARIABLE }), A).next?.[0], "a2"));
  test("le plus de sous-succès achevés", () => {
    const p = world({}, { a3: { contributes: ["a3", "a4"].map((o) => ({ objective: o, amount: 1 })) } });
    assert.equal(choice(p, A).next?.[0], "a3");
  });
  test("le plus d'actions débloquées", () => {
    const p = world({}, { a4: { unlocks: [{ unlock: "door" }] }, b1: { conditions: "unlock:door" } });
    assert.equal(choice(p, A).next?.[0], "a4");
    const q = world({}, { a4: {}, b1: { conditions: "objective:a4" } });
    assert.equal(choice(q, A).next?.[0], "a4");
  });
});

describe("refus", () => {
  test("pour la session, puis pour une occurrence seulement", () => {
    assert.equal(choice(world(), { ...A, refusals: [{ action: "a1", until: null }] }).next?.[0], "a2");
    const refusals = [{ action: "a4", until: at("2026-12-11T19:40") }];
    assert.equal(choice(world({ a4: SOON }), { ...A, refusals }).next?.[0], "a1");
    assert.equal(choice(world({ a4: SOON }), { ...A, refusals, now: at("2026-12-11T21:00") }).next?.[0], "a4");
  });
  test("une action refusée n'est pas non plus proposée à côté", () => {
    assert.deepEqual(choice(world(), { ...A, refusals: [{ action: "a2", until: null }] }).nearby, ["a3", "a4"]);
  });
});

describe("favoris (D74)", () => {
  const star = (favorites: string[], c: Partial<Context> = {}, p = world(), f: Facts = facts()) => recommend(p, f, context({ ...A, favorites, ...c }));
  const starred = (r: ReturnType<typeof star>) => r.situation.actions.filter((s) => s.favorites.length > 0).map((s) => s.action);
  const not = (id: string, r: ReturnType<typeof star>) => r.discarded.find((d) => d.action === id)?.reasons[0]?.code;

  test("passe avant le lieu courant", () => {
    const r = star(["b1"]);
    assert.deepEqual([r.next?.state.action, r.next?.why[0]], ["b1", { code: "FOR_FAVORITES", objectives: ["b1"] }]);
    assert.equal(not("a1", r), "NOT_FAVORITE");
    assert.equal(r.alternatives[0]?.place, "map:1");
  });
  test("les sous-étapes héritent de la priorité, sans être favorites", () => {
    assert.deepEqual(starred(star(["B"])), ["b1", "b2"]);
    assert.deepEqual(star(["B"]).next?.state.favorites, ["B"]);
  });
  test("un prérequis en hérite aussi", () => {
    const p = world({}, { b1: { conditions: "objective:a4" } });
    const r = star(["b1"], {}, p);
    assert.deepEqual([r.next?.state.action, r.next?.state.favorites], ["a4", ["b1"]]);
  });
  test("retirer l'étoile retire la priorité, sauf si un autre favori la donne", () => {
    const shared = world({}, { a1: { conditions: "objective:b1" }, a2: { conditions: "objective:b1" } });
    assert.deepEqual(star(["a1", "a2"], {}, shared).next?.state.favorites, ["a1", "a2"]);
    assert.deepEqual(star(["a2"], {}, shared).next?.state.favorites, ["a2"]);
    assert.deepEqual(starred(star([], {}, shared)), []);
  });
  test("favori achevé ou infaisable : n'importe quel succès", () => {
    const done = facts({ reading: { at: 0, progress: { b1: progress(1, true) } } });
    assert.equal(star(["b1"], {}, world(), done).next?.state.action, "a1");
    assert.equal(star(["b1"], {}, world({}, { b1: { conditions: "unlock:door" } })).next?.state.action, "a1");
  });
  test("un favori inactif compte quand même", () => assert.equal(star(["b1"], { active: [] }).next?.state.action, "b1"));
  test("au même lieu, favoris puis les autres", () => {
    const r = star(["a3", "a4"]);
    assert.deepEqual([r.next?.state.action, ...r.nearby.map((s) => s.action)], ["a3", "a4", "a1", "a2"]);
  });
  test("alternatives : l'autre favori, puis un non-favori", () => {
    const p = merge([world(), asPack({ ...pack(), locations: { C: { map: 3 } }, objectives: { c: objective(1) }, actions: { c: action(["c"], { location: "C" }) } })]);
    const r = star(["a1", "b1"], { active: ["goal", "c"] }, p);
    assert.deepEqual([r.next?.state.action, ...r.alternatives.map((x) => x.state.action)], ["a1", "b1", "c"]);
  });
  test("l'événement d'un non-favori ne presse plus", () => {
    assert.equal(star(["b1"], {}, world({ a4: SOON })).next?.state.action, "b1");
  });
});

describe("action choisie par le joueur", () => {
  test("elle reste la prochaine, même ailleurs", () => {
    const r = recommend(world(), facts(), context({ ...A, chosen: "b1" }));
    assert.deepEqual([r.next?.state.action, r.next?.because, r.next?.why[0]?.code], ["b1", "CHOSEN", "CHOSEN"]);
    assert.equal(r.alternatives[0]?.place, "map:1");
  });
  test("infaisable ou refusée : choix normal", () => {
    assert.equal(recommend(world({}, { b1: { conditions: "unlock:door" } }), facts(), context({ ...A, chosen: "b1" })).next?.state.action, "a1");
    assert.equal(recommend(world(), facts(), context({ ...A, chosen: "b1", refusals: [{ action: "b1", until: null }] })).next?.state.action, "a1");
  });
});

describe("catalogue sans guide", () => {
  const bare = asPack({
    ...pack(), locations: {}, unlocks: {},
    objectives: { b1: objective(1), z: objective(1), y: objective(2) },
    actions: { "cat-b1": action(["b1"], { guide: false }), "cat-z": action(["z"], { guide: false }), "cat-y": action(["y"], { guide: false }) },
  });
  const all = merge([world(), bare]);
  const active = ["goal", "z", "y"];
  test("le guide l'emporte", () => {
    assert.equal(all.actions["cat-b1"], undefined);
    assert.ok(all.actions["cat-z"] && all.actions["b1"]);
  });
  test("une action sans contribution propre (activité, lot E) est gardée, mais jamais proposée", () => {
    const farm = asPack({ ...pack(), locations: {}, unlocks: {}, objectives: {}, actions: { act: action([]) } });
    const both = merge([world(), bare, farm]);
    assert.deepEqual(both.actions["act"]?.contributes, []);
    assert.notEqual(choice(both, { active }).next?.[0], "act");
  });
  test("proposé après ce qui a un guide, avec réserve", () => {
    assert.equal(choice(all, { active }).next?.[0], "b1");
    const r = recommend(all, facts(), context({ active, favorites: ["z"] }));
    assert.deepEqual([r.next?.state.action, r.next?.state.class, r.next?.reserves.map((x) => x.code)], ["cat-z", "UNCERTAIN", ["NO_GUIDE", "PLACE_UNKNOWN"]]);
  });
  test("ce qui est commencé d'abord", () => {
    const f = facts({ reading: { at: 0, progress: { y: progress(1) } } });
    assert.equal(choice(all, { active: ["z", "y"] }, f).next?.[0], "cat-y");
  });
  test("plusieurs étapes restantes ne s'achèvent pas d'un coup", () => {
    const why = recommend(all, facts(), context({ active, favorites: ["y"] })).next?.why.map((w) => w.code);
    assert.ok(why?.includes("ADVANCES_OBJECTIVES") && !why.includes("COMPLETES_OBJECTIVES"));
  });
});

describe("explications", () => {
  const full = (p = world(), c: Partial<Context> = {}, f: Facts = facts()) => recommend(p, f, context(c));
  const not = (id: string, r: ReturnType<typeof full>) => r.discarded.find((d) => d.action === id)?.reasons;
  test("pourquoi celle-ci", () => {
    assert.deepEqual(full(world(), A).next?.why, [{ code: "SAME_PLACE", place: "map:1" }, { code: "COMPLETES_OBJECTIVES", objectives: ["a1"] }]);
    assert.deepEqual(full().next?.why[0], { code: "NEAREST_META", objective: "B", left: 1 });
    assert.deepEqual(full(world({ a4: SOON }), A).next?.why[0], { code: "EVENT_SOON", from: at("2026-12-11T19:05"), until: at("2026-12-11T19:40") });
    const p = world({}, { a4: { unlocks: [{ unlock: "door" }] }, b1: { conditions: "unlock:door" } });
    assert.deepEqual(full(p, A).next?.why.at(-1), { code: "UNLOCKS_ACTIONS", count: 1 });
  });
  test("une occurrence d'événement n'achève pas un objectif qui en demande plusieurs", () => {
    const why = (target: number) => {
      const p = world({ a1: OPEN });
      return full({ ...p, objectives: { ...p.objectives, a1: objective(target) } as never }, A).next?.why.at(-1);
    };
    assert.deepEqual(why(20), { code: "ADVANCES_OBJECTIVES", gains: [{ objective: "a1", remaining: 20 }] });
    assert.deepEqual(why(1), { code: "COMPLETES_OBJECTIVES", objectives: ["a1"] });
  });
  test("réserves", () => {
    const codes = (p: ReturnType<typeof world>, f = facts()) => full(p, { ...A, refusals: ["a2", "a3", "a4"].map((x) => ({ action: x, until: null })) }, f).next?.reserves.map((x) => x.code);
    assert.deepEqual(codes(world({ a1: SOON })), ["SCHEDULE_PROBABLE"]);
    assert.deepEqual(codes(world({ a1: VARIABLE })), ["EVENT_VARIABLE"]);
    const p = world({}, { a1: { location: undefined } });
    assert.deepEqual(full(p, { place: "objective:A" }).next?.reserves, [{ code: "PLACE_UNKNOWN" }]);
  });
  test("pourquoi pas les autres", () => {
    const r = full(world({ a4: VARIABLE }, { b2: { conditions: "unlock:door" } }), { ...A, refusals: [{ action: "a3", until: null }] });
    assert.equal(r.next?.state.action, "a1");
    assert.deepEqual(not("a2", r), [{ code: "RANKED_AFTER", criterion: "ORDER" }]);
    assert.deepEqual(not("a3", r), [{ code: "REFUSED", until: null }]);
    assert.deepEqual(not("a4", r), [{ code: "RANKED_AFTER", criterion: "CERTAINTY" }]);
    assert.deepEqual(not("b1", r), [{ code: "OTHER_PLACE", place: "map:2" }]);
    assert.deepEqual(not("b2", r), [{ code: "ACCESS_UNKNOWN", unlock: "door" }]);
  });
  test("derrière un événement", () => {
    const r = full(world({ a3: SOON, a4: OPEN }), A);
    assert.deepEqual([not("a1", r), not("a3", r)], [[{ code: "RANKED_AFTER", criterion: "EVENT_FIRST" }], [{ code: "RANKED_AFTER", criterion: "EVENT_ORDER" }]]);
  });
});

describe("question", () => {
  const locked = (conditions: Record<string, object | string>) => world({}, Object.fromEntries(Object.entries(conditions).map(([k, c]) => [k, { conditions: c }])));
  test("l'accès qui libère le plus", () => {
    const p = locked({ a1: "unlock:step", a2: "unlock:door", a3: "unlock:door" });
    assert.deepEqual(choice(p).question, { id: "unlock:door", kind: "ACCESS", unlock: "door", frees: 2 });
  });
  test("les accès d'un même groupe : une seule question", () => {
    const grouped = (conditions: Record<string, string>) => {
      const p = locked(conditions);
      return { ...p, unlocks: { ...p.unlocks, door: { scope: "ACCOUNT" as const, group: "season" }, step: { scope: "CHARACTER" as const, group: "season" } } };
    };
    const p = grouped({ a1: "unlock:step", a2: "unlock:door", a3: "unlock:door" });
    assert.deepEqual(choice(p).question, { id: "group:season", kind: "ACCESS_GROUP", group: "season", unlocks: ["door", "step"], frees: 3 });
    assert.equal(choice(p, { postponed: ["group:season"] }).question, null);
    assert.equal(choice(grouped({ a1: "unlock:step" })).question?.kind, "ACCESS");
  });
  test("remise à plus tard : la suivante", () => {
    const p = locked({ a1: "unlock:step", a2: "unlock:door" });
    assert.equal(choice(p, { postponed: ["unlock:door"] }).question?.id, "unlock:step");
    assert.equal(choice(p, { postponed: ["unlock:door", "unlock:step"] }).question, null);
  });
  test("inutile si l'action est arrêtée par autre chose", () => {
    assert.equal(choice(locked({ a1: { all: ["unlock:door", "objective:b1"] } })).question, null);
  });
  test("accès de personnage : d'abord savoir lequel", () => {
    const { character: _, ...anonymous } = context();
    const ask = (postponed: string[]) => recommend(locked({ a1: "unlock:step" }), facts(), { ...anonymous, postponed }).question;
    assert.deepEqual(ask([]), { id: "character", kind: "CHARACTER" });
    assert.equal(ask(["character"]), null);
  });
  test("terminée mais sans progrès constaté", () => {
    const done = (current: number) => facts({ reading: { at: NOW, progress: { a1: progress(current, current === 1) } }, executions: [{ action: "a1", state: "COMPLETED", at: NOW - 1 }] });
    assert.deepEqual(choice(world(), {}, done(0)).question, { id: "confirm:a1", kind: "NOT_CONFIRMED", action: "a1" });
    assert.equal(choice(world(), {}, done(1)).question, null);
    assert.equal(choice(world(), { postponed: ["confirm:a1"] }, done(0)).question, null);
  });
});

describe("en passant (D87)", () => {
  // a1 et a2 servent le favori A ; a2 remplit aussi « extra » en passant.
  const p = () => {
    const w = world();
    return asPack({ ...w, objectives: { ...w.objectives, extra: objective(1) }, actions: { ...w.actions, a2: { ...w.actions.a2!, contributes: [{ objective: "a2", amount: 1 }, { objective: "extra", amount: 1 }] } } });
  };
  test("certain avant « en passant » (D99)", () => {
    const w = p();
    const uncertain = asPack({ ...w, events: { a2: { location: "A", availability: "VARIABLE" } }, actions: { ...w.actions, a2: { ...w.actions.a2!, event: "a2" } } });
    assert.equal(recommend(uncertain, facts(), context({ active: ["goal", "extra"], favorites: ["A"], place: "map:1" })).next?.state.action, "a1");
  });
  test("à priorité égale, l'action qui remplit le plus en passant d'abord, et elle le dit", () => {
    const r = recommend(p(), facts(), context({ active: ["goal", "extra"], favorites: ["A"], place: "map:1" }));
    assert.equal(r.next?.state.action, "a2");
    assert.deepEqual(r.next?.state.passing, ["extra"]);
    assert.deepEqual(r.next?.why.find((x) => x.code === "IN_PASSING"), { code: "IN_PASSING", objectives: ["extra"] });
  });
  test("sans favori : tout ce qu'elle fait avancer compte", () => {
    const r = recommend(p(), facts(), context({ active: ["goal", "extra"], place: "map:1" }));
    assert.deepEqual([r.next?.state.action, r.next?.state.passing], ["a2", ["a2", "extra"]]);
    assert.equal(r.next?.why.some((x) => x.code === "IN_PASSING"), false);
  });
});

describe("remise et priorités du mode (D99)", () => {
  const DAILY = { reset: { period: "DAY", at: "00:00" } };
  /** `boss` : seul moyen de faire `wb` (rappel `remind` sans lieu à part), de 19:30 à 19:40 toutes les 2 h ; `b1` fait `daily` n'importe quand. */
  const daily = (withBoss = true) =>
    pack({
      locations: { A: { map: 1 }, B: { map: 2 } },
      events: withBoss ? { boss: { location: "A", availability: "RECURRING", cycle: LATER } } : {},
      objectives: { wb: objective(1, DAILY), daily: objective(1, DAILY) },
      actions: {
        remind: action(["wb"], { scope: "ACCOUNT", guide: false }),
        ...(withBoss ? { boss: action(["wb"], { scope: "ACCOUNT", location: "A", event: "boss" }) } : {}),
        b1: action(["daily"], { scope: "ACCOUNT", location: "B" }),
      },
    });
  const listed = facts({ offers: { at: NOW, listed: { wb: true, daily: true } } });
  const run = (p = daily(), now = NOW, c: Partial<Context> = {}) => recommend(p, listed, context({ now, active: [], favorites: ["wb", "daily"], ...B, ...c }));

  test("un rappel sans lieu ne remplace pas l'événement, et n'est proposé que seul", () => {
    const r = run();
    assert.deepEqual([r.next?.state.action, r.next?.because], ["b1", "SAME_PLACE"]);
    assert.ok(!r.alternatives.some((x) => x.state.action === "remind"));
    assert.ok(run(daily(false)).alternatives.some((x) => x.state.action === "remind"));
  });
  test("le prochain retour sert les favoris et compte les occasions avant la remise", () => {
    assert.deepEqual(run().upcoming, { action: "boss", from: at("2026-12-11T19:30"), chances: 3 });
    assert.equal(run(daily(), NOW, { favorites: ["daily"] }).upcoming, null);
  });
  test("un événement irremplaçable avant la remise passe avant le lieu courant", () => {
    const soon = run(daily(), at("2026-12-11T19:25"));
    assert.deepEqual([soon.next?.state.action, soon.next?.because], ["boss", "EVENT_SOON"]);
    assert.deepEqual(soon.next?.why.find((w) => w.code === "BEFORE_RESET"), { code: "BEFORE_RESET", chances: 3, until: at("2026-12-12T00:00") });
    assert.deepEqual(run(daily(), at("2026-12-11T23:35")).next?.why.find((w) => w.code === "BEFORE_RESET"), { code: "BEFORE_RESET", chances: 1, until: at("2026-12-12T00:00") });
  });
  test("rang des favoris : le plus petit d'abord, avant le méta le plus proche", () => {
    assert.equal(choice(world(), { favorites: ["A", "B"] }).next?.[0], "b1");
    assert.equal(recommend(world(), facts(), context({ favorites: ["A", "B"], priority: { A: 0, B: 1 } })).next?.state.action, "a1");
  });
});
