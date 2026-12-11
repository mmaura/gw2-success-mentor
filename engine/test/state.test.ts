import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { asPack, PackError, situation } from "../src/index.ts";
import { all, any, atLeast, type Truth } from "../src/logic.ts";
import { required } from "../src/pack.ts";
import { periodAt, windowAt } from "../src/schedule.ts";
import { action, at, context, facts, NOW, objective, one, pack, progress } from "./helpers.ts";

const T: Truth = "TRUE", F: Truth = "FALSE", U: Truth = "UNKNOWN";

describe("logique à trois états", () => {
  test("ALL, ANY, AT_LEAST", () => {
    assert.deepEqual([all([T, T]), all([T, U]), all([F, U]), all([])], [T, U, F, T]);
    assert.deepEqual([any([F, F]), any([F, U]), any([T, U]), any([])], [F, U, T, F]);
    assert.deepEqual([atLeast(2, [T, T, U]), atLeast(2, [T, U, F]), atLeast(2, [T, F, F])], [T, U, F]);
  });
  test("feuilles indispensables", () => {
    assert.deepEqual([...required({ all: ["a", { any: ["b", { all: ["b", "c"] }] }] })], ["a", "b"]);
  });
});

describe("objectifs", () => {
  const state = (p = pack(), f = facts()) => situation(p, f, context()).objectives.get("goal");
  test("jamais lu : inconnu, pas zéro", () => {
    const { reading: _, ...unread } = facts();
    assert.deepEqual(state(pack(), unread), { status: "UNKNOWN", knowledge: "UNKNOWN", current: null, target: 1 });
  });
  test("absent de la lecture : selon la règle du pack", () => {
    assert.equal(state()?.current, 0);
    assert.equal(state(pack({ objectives: { goal: objective(1, { validation: "strict" }) } }))?.status, "UNKNOWN");
  });
  test("le palier le plus élevé décide", () => {
    const p = pack({ objectives: { goal: { tiers: [1, 5], validation: "counter" } } });
    assert.equal(state(p, facts({ reading: { at: 0, progress: { goal: progress(4) } } }))?.status, "INCOMPLETE");
    assert.equal(state(p, facts({ reading: { at: 0, progress: { goal: progress(5, true) } } }))?.status, "ACHIEVED");
  });

  const meta = (completion: string, read: object, validation = "strict") =>
    state(
      pack({ objectives: { goal: objective(1, { validation, members: ["a", "b"], completion }), a: objective(1), b: objective(1) }, actions: {} }),
      facts({ reading: { at: 0, progress: read as never } }),
    );
  test("N parmi M : un membre suffit", () => {
    assert.equal(meta("EQUIVALENT", { a: progress(1, true) })?.status, "ACHIEVED");
    assert.equal(meta("EQUIVALENT", {})?.status, "INCOMPLETE");
  });
  test("lecture et composition opposées : contradiction", () => {
    const s = meta("EQUIVALENT", { a: progress(1, true) }, "counter");
    assert.deepEqual([s?.status, s?.knowledge], ["UNKNOWN", "CONFLICTING"]);
  });
  test("ALL et ANY", () => {
    assert.equal(meta("ALL", { a: progress(1, true) }, "counter")?.status, "INCOMPLETE");
    assert.equal(meta("ANY", { a: progress(1, true) }, "counter")?.status, "ACHIEVED");
  });
  test("contradiction d'un membre : le parent lu directement n'est pas touché (D65)", () => {
    const p = pack({
      objectives: {
        goal: objective(1, { members: ["m"], completion: "EQUIVALENT" }),
        m: objective(1, { members: ["a"], completion: "EQUIVALENT" }), a: objective(1),
      }, actions: {},
    });
    const s = situation(p, facts({ reading: { at: 0, progress: { a: progress(1, true) } } }), context()).objectives;
    assert.equal(s.get("m")?.knowledge, "CONFLICTING");
    assert.equal(s.get("goal")?.status, "INCOMPLETE");
  });
  test("cycle refusé", () => {
    assert.throws(() => state(pack({ objectives: { goal: objective(1, { members: ["goal"], completion: "ANY" }) } })), PackError);
  });
});

describe("accès", () => {
  const p = (conditions: object, over = {}) => pack({ actions: { act: action(["goal"], { conditions }) }, objectives: { goal: objective(5) }, ...over });
  const door = (f = facts()) => situation(p({ all: ["unlock:door", "unlock:step"] }), f, context()).accesses.get("door");
  const started = { at: 0, progress: { goal: progress(1) } };

  test("inconnu sans information", () => assert.deepEqual(door(), { truth: U, deduced: false }));
  test("déduit d'une progression, portée compte seulement", () => {
    assert.deepEqual(door(facts({ reading: started })), { truth: T, deduced: true });
    const known = situation(p({ all: ["unlock:door", "unlock:step"] }), facts({ reading: started }), context()).accesses;
    assert.equal(known.get("step")?.truth, U);
  });
  test("pas déduit si une seule des voies l'exige", () => {
    assert.equal(situation(p({ any: ["unlock:door", "unlock:step"] }), facts({ reading: started }), context()).accesses.get("door")?.truth, U);
    const two = pack({ actions: { act: action(["goal"], { conditions: "unlock:door" }), other: action(["goal"]) } });
    assert.equal(situation(two, facts({ reading: started }), context()).accesses.get("door")?.truth, U);
  });
  test("le joueur l'emporte sur la déduction, et son dernier avis sur les précédents", () => {
    const said = (value: boolean, when: number) => ({ unlock: "door", value, at: when });
    assert.deepEqual(door(facts({ reading: started, accesses: [said(true, 1), said(false, 2)] })), { truth: F, deduced: false });
    assert.equal(door(facts({ accesses: [said(true, 1), said(false, 1)] }))?.truth, U);
  });
  test("accès de personnage : seulement pour ce personnage", () => {
    const f = facts({ accesses: [{ unlock: "step", value: true, at: 1, character: "Alpha" }] });
    const truth = (character?: string) => situation(pack(), f, { now: NOW, active: ["goal"], ...(character ? { character } : {}) }).accesses.get("step")?.truth;
    assert.deepEqual([truth("Alpha"), truth("Beta"), truth()], [T, U, U]);
  });
  test("une action terminée ouvre ce qu'elle déclare, pour son personnage", () => {
    const q = pack({ actions: { act: action(["goal"], { unlocks: [{ unlock: "step" }] }) } });
    const f = facts({ executions: [{ action: "act", state: "COMPLETED", at: 1, character: "Alpha" }] });
    assert.deepEqual(situation(q, f, context()).accesses.get("step"), { truth: T, deduced: true });
    assert.equal(situation(q, f, context({ character: "Beta" })).accesses.get("step")?.truth, U);
  });
});

describe("étape constatée par l'API", () => {
  const p = pack({
    objectives: { goal: objective(1) },
    actions: { act: action(["goal"], { conditions: { all: ["unlock:door", "unlock:step"] }, repeat: { limit: "UNIQUE" } }) },
  });
  const seen = (character: string) => facts({ executions: [{ action: "act", state: "COMPLETED", at: NOW, observed: true, character }] });
  test("prouve ses accès, pour son personnage", () => {
    const known = (c: string) => [...situation(p, seen(c), context()).accesses.values()].map((a) => a.truth);
    assert.deepEqual([known("Alpha"), known("Beta")], [[T, T], [T, U]]);
  });
  test("ne compte ni comme limite atteinte, ni comme attente de confirmation", () => {
    assert.deepEqual(one(p, seen("Alpha")).reasons, [{ code: "LIMIT_UNKNOWN" }]);
  });
  test("le joueur peut la démentir", () => {
    const f = { ...seen("Alpha"), accesses: [{ unlock: "step", value: false, at: 0, character: "Alpha" }] };
    assert.equal(one(p, f).class, "BLOCKED");
  });
});

describe("classes d'action", () => {
  test("READY", () => {
    const a = one(pack());
    assert.deepEqual([a.class, a.reasons, a.reserves, a.gains], ["READY", [], [], [{ objective: "goal", remaining: 1 }]]);
  });
  const locked = pack({ actions: { act: action(["goal"], { conditions: { all: ["unlock:door"] } }) } });
  test("TO_CONFIRM, BLOCKED, puis READY selon l'accès", () => {
    assert.deepEqual(one(locked).reasons, [{ code: "ACCESS_UNKNOWN", unlock: "door" }]);
    assert.equal(one(locked).class, "TO_CONFIRM");
    const said = (value: boolean) => one(locked, facts({ accesses: [{ unlock: "door", value, at: 1 }] }));
    assert.deepEqual([said(false).class, said(false).reasons], ["BLOCKED", [{ code: "ACCESS_MISSING", unlock: "door" }]]);
    assert.equal(said(true).class, "READY");
  });
  test("une déduction est toujours signalée", () => {
    const p = pack({ objectives: { goal: objective(5) }, actions: { act: action(["goal"], { conditions: "unlock:door" }) } });
    const a = one(p, facts({ reading: { at: 0, progress: { goal: progress(2) } } }));
    assert.deepEqual([a.class, a.reserves, a.gains[0]?.remaining], ["READY", [{ code: "ACCESS_DEDUCED", unlock: "door" }], 3]);
  });
  test("ce qui est faux l'emporte sur l'inconnu", () => {
    const p = pack({ actions: { act: action(["goal"], { conditions: { all: ["unlock:door", "unlock:step"] } }) } });
    const a = one(p, facts({ accesses: [{ unlock: "door", value: false, at: 1 }] }));
    assert.deepEqual([a.class, a.reasons.length], ["BLOCKED", 1]);
  });

  const event = (definition: object, now = NOW) =>
    one(pack({ events: { e: { location: "l", ...definition } }, actions: { act: action(["goal"], { event: "e" }) } }), facts(), context({ now }));
  test("événement variable : incertain", () => assert.deepEqual(event({ availability: "VARIABLE" }).reasons, [{ code: "EVENT_VARIABLE", event: "e" }]));
  test("événement à horaire : fermé puis ouvert", () => {
    const cycle = { lead: [{ open: false, minutes: 20 }], pattern: [{ open: false, minutes: 45 }, { open: true, minutes: 35 }, { open: false, minutes: 40 }] };
    const before = event({ availability: "RECURRING", cycle });
    assert.deepEqual([before.class, before.reasons], ["BLOCKED", [{ code: "EVENT_CLOSED", until: at("2026-12-11T19:05") }]]);
    const during = event({ availability: "RECURRING", cycle }, at("2026-12-11T19:05"));
    assert.deepEqual([during.class, during.window?.until, during.reserves[0]?.code], ["READY", at("2026-12-11T19:40"), "SCHEDULE_PROBABLE"]);
  });

  test("un événement fermé ne masque pas un accès inconnu", () => {
    const cycle = { lead: [], pattern: [{ open: false, minutes: 60 }] };
    const p = pack({ events: { e: { location: "l", availability: "RECURRING", cycle } }, actions: { act: action(["goal"], { event: "e", conditions: "unlock:door" }) } });
    const a = one(p);
    assert.deepEqual([a.class, a.reasons.map((r) => r.code)], ["BLOCKED", ["EVENT_CLOSED", "ACCESS_UNKNOWN"]]);
  });

  const daily = pack({ actions: { act: action(["goal"], { repeat: { limit: "LIMITED", count: 1, period: "DAY", reset: "00:00", scope: "ACCOUNT" } }) } });
  const ran = (when: string, state: "COMPLETED" | "ABANDONED" = "COMPLETED") =>
    one(daily, facts({ reading: { at: NOW, progress: {} }, executions: [{ action: "act", state, at: at(when), character: "Beta" }] }));
  test("limite quotidienne", () => {
    assert.deepEqual([one(daily).class, one(daily).reasons], ["UNCERTAIN", [{ code: "LIMIT_UNKNOWN" }]]);
    assert.deepEqual(ran("2026-12-11T00:00").reasons, [{ code: "LIMIT_REACHED", until: at("2026-12-12T00:00") }]);
    assert.equal(ran("2026-12-10T23:59").class, "UNCERTAIN");
    assert.equal(ran("2026-12-11T10:00", "ABANDONED").class, "UNCERTAIN");
  });
  test("terminée mais non confirmée : retirée jusqu'à la lecture suivante", () => {
    const run = (readAt: number) => one(pack(), facts({ reading: { at: readAt, progress: {} }, executions: [{ action: "act", state: "COMPLETED", at: 100 }] }));
    assert.deepEqual(run(50).reasons, [{ code: "AWAITING_CONFIRMATION" }]);
    assert.equal(run(200).class, "READY");
  });
});

describe("actions utiles", () => {
  const ids = (p = pack(), f = facts(), active = ["goal"]) => situation(p, f, context({ active })).actions.map((a) => a.action);
  test("seulement celles des objectifs actifs et inachevés", () => {
    assert.deepEqual(ids(pack(), facts(), []), []);
    assert.deepEqual(ids(pack(), facts({ reading: { at: 0, progress: { goal: progress(1, true) } } })), []);
    assert.throws(() => ids(pack(), facts(), ["absent"]), PackError);
  });
  test("méta achevé : ses membres ne comptent plus", () => {
    const p = pack({ objectives: { goal: objective(1, { members: ["a", "b"], completion: "EQUIVALENT" }), a: objective(1), b: objective(1) }, actions: { act: action(["b"]) } });
    assert.deepEqual(ids(p), ["act"]);
    assert.deepEqual(ids(p, facts({ reading: { at: 0, progress: { a: progress(1, true), goal: progress(1, true) } } })), []);
  });
  test("élément déjà obtenu", () => {
    const part = (index: number) => ({ contributes: [{ objective: "goal", amount: 1, element: { index } }] });
    const p = pack({ objectives: { goal: objective(2) }, actions: { x: action([], part(0)), y: action([], part(1)) } });
    assert.deepEqual(ids(p, facts({ reading: { at: 0, progress: { goal: progress(1, false, [0]) } } })), ["y"]);
  });
  test("prérequis d'une action utile", () => {
    const p = pack({
      objectives: { goal: objective(1), before: objective(1) },
      actions: { act: action(["goal"], { conditions: { all: ["objective:before"] } }), first: action(["before"]) },
    });
    assert.deepEqual(ids(p), ["act", "first"]);
    assert.deepEqual(one(p).reasons, [{ code: "OBJECTIVE_REQUIRED", objective: "before" }]);
  });
  test("action ouvrant un accès manquant, mais pas un accès inconnu", () => {
    const p = pack({
      objectives: { goal: objective(1), old: objective(1) },
      actions: { act: action(["goal"], { conditions: "unlock:step" }), key: action(["old"], { unlocks: [{ unlock: "step" }] }) },
    });
    const old = { reading: { at: 0, progress: { old: progress(1, true) } } };
    assert.deepEqual(ids(p, facts(old)), ["act"]);
    const f = facts({ ...old, accesses: [{ unlock: "step", value: false, at: 1, character: "Alpha" }] });
    assert.deepEqual(one(p, f, context(), "key").opens, ["step"]);
  });
});

describe("horaires", () => {
  const cycle = { lead: [{ open: true, minutes: 25 }], pattern: [{ open: false, minutes: 80 }, { open: true, minutes: 40 }] };
  test("fenêtre qui franchit minuit", () => {
    assert.deepEqual(windowAt(cycle, at("2026-12-11T23:50")), { from: at("2026-12-11T23:45"), until: at("2026-12-12T00:25") });
    assert.deepEqual(windowAt(cycle, at("2026-12-12T00:10")), { from: at("2026-12-11T23:45"), until: at("2026-12-12T00:25") });
  });
  test("la fin est exclue", () => assert.equal(windowAt(cycle, at("2026-12-12T00:25"))?.from, at("2026-12-12T01:45")));
  test("jamais ouvert, ou mal formé", () => {
    assert.equal(windowAt({ lead: [], pattern: [{ open: false, minutes: 60 }] }, NOW), null);
    assert.throws(() => windowAt({ lead: [], pattern: [{ open: true, minutes: 0 }] }, NOW), PackError);
  });
  test("période quotidienne", () => {
    assert.deepEqual(periodAt("DAY", "07:30", at("2026-12-11T07:29")), { from: at("2026-12-10T07:30"), until: at("2026-12-11T07:30") });
    assert.throws(() => periodAt("WEEK", "07:30", NOW), PackError);
  });
});

test("format de pack inconnu refusé", () => assert.throws(() => asPack({ format: 2 }), PackError));
