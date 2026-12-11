import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { Reading } from "../src/api/gw2.ts";
import type { Content } from "../src/app/content.ts";
import { KEPT, record, type Entry } from "../src/app/journal.ts";
import { changeLine } from "../src/app/view.ts";

const reading = (at: number, over: Partial<Reading> = {}): Reading => ({ at, account: "acc", achievements: [], masteries: [], characters: ["A"], quests: {}, ...over });
const content = { objectives: { "ach-1": { api: 1 } }, actions: {}, categories: {}, texts: { "objectives.ach-1.title": "Un", "elements.ach-1.2.title": "Gobeur" } } as unknown as Content;

describe("journal", () => {
  test("première lecture, ou rien de neuf : aucune entrée", () => {
    assert.deepEqual(record([], undefined, reading(1)), []);
    assert.deepEqual(record([], reading(1), reading(2)), []);
  });
  test("progression, élément obtenu, achèvement", () => {
    const [entry] = record([], reading(1, { achievements: [{ id: 1, current: 1, bits: [0] }] }), reading(2, { achievements: [{ id: 1, current: 2, bits: [0, 2], done: true }] }));
    assert.deepEqual([entry?.since, entry?.at], [1, 2]);
    assert.deepEqual(entry?.changes, [{ kind: "PROGRESS", api: 1, from: 1, to: 2, done: true, elements: [2] }]);
    assert.deepEqual(changeLine(content, entry!.changes[0]!), { id: "ach-1", name: "Un", text: "Terminé · 1 → 2", detail: "Gobeur", done: true });
  });
  test("succès absent du contenu : son identifiant, jamais un nom inventé", () => {
    assert.equal(changeLine(content, { kind: "PROGRESS", api: 9, from: null, to: 3, done: false, elements: [] }).name, "Succès n° 9");
  });
  test("maîtrise et étapes ; un personnage lu pour la première fois n'a pas changé", () => {
    const [entry] = record([], reading(1, { quests: { A: [1] } }), reading(2, { masteries: [{ id: 13, level: 2 }], quests: { A: [1, 5], B: [7] } }));
    assert.deepEqual(entry?.changes, [{ kind: "MASTERY", id: 13, level: 2 }, { kind: "STEPS", character: "A", quests: [5] }]);
    assert.equal(changeLine(content, entry!.changes[1]!).text, "étape n° 5");
  });
  test("autre compte : oublié ; longueur bornée", () => {
    const old: Entry[] = Array.from({ length: KEPT }, (_, i) => ({ at: -i, since: -i - 1, changes: [] }));
    assert.deepEqual(record(old, reading(1), reading(2, { account: "x" })), []);
    const next = record(old, reading(1), reading(2, { achievements: [{ id: 1, current: 1 }] }));
    assert.deepEqual([next.length, next[0]?.at], [KEPT, 2]);
  });
});
