import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { asPack, merge, recommend, type Context, type Goal } from "../src/index.ts";
import { action, context, facts, objective, pack, progress } from "./helpers.ts";

const NOW_GOAL: Goal = { value: "points", prefer: "NOW" };
const MOST: Goal = { value: "points", prefer: "MOST" };
const worth = (points: number[], over: object = {}) => ({ ...objective(0), tiers: points.map((_, i) => i + 1), values: { points }, ...over });

/** Chaque objectif a son action du même nom ; `at` : carte de chacun. */
function world(objectives: Record<string, object>, at: Record<string, number> = {}, over: Record<string, object> = {}) {
  const ids = Object.keys(objectives).filter((id) => !("members" in objectives[id]!));
  return pack({
    objectives, locations: Object.fromEntries(Object.entries(at).map(([id, map]) => [id, { map }])),
    actions: Object.fromEntries(ids.map((id) => [id, action([id], { ...(id in at ? { location: id } : {}), ...over[id] })])),
  });
}
const run = (p: ReturnType<typeof world>, goal: Goal | undefined, c: Partial<Context> = {}, current: Record<string, number> = {}) =>
  recommend(p, facts({ reading: { at: 0, progress: Object.fromEntries(Object.entries(current).map(([k, n]) => [k, progress(n)])) } }),
    context({ active: Object.keys(p.objectives), ...(goal ? { goal } : {}), ...c }));
const gain = (r: ReturnType<typeof run>, id: string) => r.goal?.worth.get(id);
const unguided = { guide: false };

describe("gain", () => {
  test("sans but : rien n'est calculé", () => assert.equal(run(world({ a: worth([5]) }), undefined).goal, null));
  test("paliers déjà payés exclus", () => {
    const p = world({ a: worth([1, 2, 4]) });
    assert.deepEqual([gain(run(p, NOW_GOAL), "a"), gain(run(p, NOW_GOAL, {}, { a: 1 }), "a")], [{ now: 7, next: 7 }, { now: 6, next: 6 }]);
  });
  test("sans guide : une étape seulement", () => {
    const p = world({ a: worth([0, 0, 4]), b: worth([3, 4]) }, {}, { a: unguided, b: unguided });
    const r = run(p, NOW_GOAL);
    assert.deepEqual([gain(r, "a"), gain(r, "b")], [{ now: 0, next: 4 }, { now: 3, next: 3 }]);
    assert.deepEqual(gain(run(p, NOW_GOAL, {}, { a: 2 }), "a"), { now: 4, next: 4 });
  });
  test("le dernier membre achève aussi le méta, en cascade", () => {
    const p = world({ a: worth([1]), m: worth([10], { members: ["a"], completion: "EQUIVALENT" }), top: worth([100], { members: ["m"], completion: "EQUIVALENT" }) });
    assert.deepEqual(gain(run(p, NOW_GOAL), "a"), { now: 111, next: 111 });
    assert.deepEqual(gain(run(p, NOW_GOAL, { active: ["a", "m"] }), "a"), { now: 11, next: 11 });
  });
  test("sans gain propre : celui du méta, à la clé", () => {
    const p = world({ a: objective(1), b: objective(1), m: { ...objective(2, { members: ["a", "b"], completion: "EQUIVALENT" }), values: { points: [10] } } });
    assert.deepEqual(gain(run(p, NOW_GOAL), "a"), { now: 0, next: 10 });
  });
});

describe("choix selon le but", () => {
  const next = (r: ReturnType<typeof run>) => r.next?.state.action;
  const p = world({ a: worth([1]), b: worth([0, 0, 9]), c: objective(1) }, {}, { b: unguided });
  test("tout de suite, ou le plus gros", () => assert.deepEqual([next(run(p, NOW_GOAL)), next(run(p, MOST))], ["a", "b"]));
  test("quitte le lieu si rien n'y sert le but, sinon y reste", () => {
    const q = world({ a: worth([9]), b: worth([1]), c: objective(1) }, { a: 1, b: 2, c: 3 });
    assert.deepEqual([next(run(q, NOW_GOAL, { place: "map:2" })), next(run(q, NOW_GOAL, { place: "map:3" }))], ["b", "a"]);
    assert.deepEqual(run(q, NOW_GOAL, { place: "map:3" }).discarded.find((x) => x.action === "c")?.reasons, [{ code: "NOT_GOAL" }]);
  });
  test("favori d'abord ; le but départage les favoris", () => {
    assert.equal(next(run(p, NOW_GOAL, { favorites: ["c"] })), "c");
    assert.equal(next(run(p, NOW_GOAL, { favorites: ["c", "a"] })), "a");
  });
  test("une action choisie reste la prochaine", () => assert.equal(next(run(p, NOW_GOAL, { chosen: "c" })), "c"));
  test("plus rien ne le sert : choix habituel", () => {
    const r = run(p, NOW_GOAL, {}, { a: 1, b: 3 });
    assert.deepEqual([next(r), r.goal?.worth.size], ["c", 0]);
  });
  test("un événement qui ouvre ailleurs ne l'emporte qu'à gain égal", () => {
    const soon = { lead: [{ open: false, minutes: 20 }], pattern: [{ open: false, minutes: 45 }, { open: true, minutes: 35 }, { open: false, minutes: 40 }] };
    const q = (points: number) => ({ ...world({ a: worth([points]), b: worth([1]) }, { a: 1, b: 2 }, { b: { event: "e" } }), events: { e: { location: "b", availability: "RECURRING" as const, cycle: soon } } });
    assert.deepEqual([next(run(q(9), NOW_GOAL)), next(run(q(1), NOW_GOAL))], ["a", "b"]);
  });
});

test("réunion : un guide sans valeurs les prend au catalogue", () => {
  const guide = world({ a: objective(1) }), catalogue = world({ a: worth([5]) });
  assert.deepEqual(merge([asPack(guide), asPack(catalogue)]).objectives.a?.values, { points: [5] });
});
