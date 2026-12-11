import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { recommend, type Context, type Facts } from "../src/index.ts";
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
  test("décide du lieu quand il faut en changer, s'il va ouvrir", () => {
    assert.deepEqual(choice(world({ a4: SOON })).next, ["a4", "EVENT_SOON"]);
    assert.deepEqual(choice(world({ a4: OPEN })).next, ["b1", "NEAREST_META"]);
  });
  test("celui qui ferme le premier d'abord", () => assert.deepEqual(choice(world({ a3: SOON, a4: OPEN }), A).next, ["a4", "EVENT_OPEN"]));
  test("l'avance se règle", () => {
    assert.equal(choice(world({ a4: LATER }), A).next?.[0], "a1");
    assert.deepEqual(choice(world({ a4: LATER }), { ...A, leadMinutes: 40 }).next, ["a4", "EVENT_SOON"]);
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

describe("question", () => {
  const locked = (conditions: Record<string, object | string>) => world({}, Object.fromEntries(Object.entries(conditions).map(([k, c]) => [k, { conditions: c }])));
  test("l'accès qui libère le plus", () => {
    const p = locked({ a1: "unlock:step", a2: "unlock:door", a3: "unlock:door" });
    assert.deepEqual(choice(p).question, { id: "unlock:door", kind: "ACCESS", unlock: "door", frees: 2 });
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
