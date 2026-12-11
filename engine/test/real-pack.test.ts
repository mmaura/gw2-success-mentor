/** Pack réel compilé ; ignoré tant que `dist/` n'existe pas (builder/README.md). */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { asPack, outlook, recommend, situation } from "../src/index.ts";
import { context, facts, NOW } from "./helpers.ts";

const PATH = new URL("../../dist/packs/seasons-of-the-dragons.json", import.meta.url);

describe("Saisons des dragons", { skip: !existsSync(PATH) && "dist/ absent" }, () => {
  const load = () => asPack(JSON.parse(readFileSync(PATH, "utf8")));
  const run = (pack = load(), now = NOW) => situation(pack, facts(), context({ active: ["ach-5790"], now }));

  test("déterministe, et sans modifier ses entrées", () => {
    const pack = load();
    const before = JSON.stringify(pack);
    const show = (s: ReturnType<typeof run>) => JSON.stringify([[...s.objectives], [...s.accesses], s.actions]);
    assert.equal(show(run(pack)), show(run()));
    assert.equal(JSON.stringify(pack), before);
  });
  test("tout sous-succès inachevé a au moins une action utile", () => {
    const pack = load();
    const served = new Set(run(pack).actions.flatMap((a) => a.gains.map((g) => g.objective)));
    const missing: string[] = [];
    const visit = (id: string): void => {
      const { members } = pack.objectives[id]!;
      if (members) members.forEach(visit);
      else if (!served.has(id)) missing.push(id);
    };
    visit("ach-5790");
    assert.deepEqual(missing, []);
  });
  test("une action non prête dit toujours pourquoi", () => {
    for (const a of run().actions) assert.equal(a.class === "READY", a.reasons.length === 0, a.action);
  });
  test("compte vierge : rien n'est proposable sans réponse du joueur", () => {
    assert.equal(run().actions.filter((a) => a.class === "READY" || a.class === "UNCERTAIN").length, 0);
  });
  test("tout objectif à atteindre a une action réalisable, ou une raison de blocage", () => {
    const accesses = Object.keys(load().unlocks).map((unlock) => ({ unlock, value: true, at: 0, character: "Alpha" }));
    for (const f of [facts(), facts({ accesses }), facts({ accesses: accesses.map((a) => ({ ...a, value: false })) })]) {
      const all = outlook(situation(load(), f, context({ active: ["ach-5790"] })));
      assert.ok(all.size > 200);
      for (const [id, o] of all) {
        assert.ok(o.doable.length > 0 || (o.stopped.length > 0 && o.stopped.every((s) => s.reasons.length > 0)), id);
      }
    }
  });
  test("toute action utile est proposée, ou écartée avec une raison", () => {
    const accesses = Object.keys(load().unlocks).map((unlock) => ({ unlock, value: true, at: 0, character: "Alpha" }));
    for (let h = 0; h < 48; h++) {
      for (const place of [undefined, "map:1343", "map:1330"]) {
        const r = recommend(load(), facts({ accesses }), context({ active: ["ach-5790"], now: NOW + h * 1_800_000, ...(place ? { place } : {}) }));
        assert.ok(r.next && r.next.why.length > 0);
        assert.equal(r.discarded.length, r.situation.actions.length - 1);
        assert.ok(r.discarded.every((d) => d.reasons.length > 0));
      }
    }
  });
  test("tous les horaires se calculent à toute heure", () => {
    for (let h = 0; h < 24; h++) run(load(), NOW + h * 3_600_000);
  });
  test("exemple de ENGINE.md §7 : Drakkar d'abord, l'événement d'ailleurs en alternative", () => {
    const pack = load();
    const accesses = Object.keys(pack.unlocks).map((unlock) => ({ unlock, value: true, at: 0, character: "Alpha" }));
    const r = recommend(pack, facts({ accesses }), context({ active: ["ach-5790"], place: "map:1343" }));
    assert.deepEqual([r.next?.state.action, r.next?.because], ["sii-drakkar", "EVENT_SOON"]);
    assert.ok(r.nearby.some((s) => s.action === "gen-5936"));
    assert.deepEqual([r.alternatives[0]?.state.action, r.alternatives[0]?.because], ["gen-5966", "EVENT_SOON"]);
    assert.equal(r.question, null);
  });
  test("répondre oui à chaque question finit par tout libérer", () => {
    const pack = load();
    const accesses: { unlock: string; value: boolean; at: number; character: string }[] = [];
    const freed: number[] = [];
    for (let n = 0; n <= Object.keys(pack.unlocks).length; n++) {
      const r = recommend(pack, facts({ accesses }), context({ active: ["ach-5790"] }));
      freed.push(r.situation.actions.filter((a) => !a.reasons.some((x) => x.code === "ACCESS_UNKNOWN")).length);
      if (!r.question) break;
      const asked = r.question.kind === "ACCESS" ? [r.question.unlock] : r.question.kind === "ACCESS_GROUP" ? r.question.unlocks : [];
      assert.ok(asked.length > 0);
      accesses.push(...asked.map((unlock) => ({ unlock, value: true, at: 0, character: "Alpha" })));
    }
    assert.ok(freed.every((x, n) => n === 0 || x >= freed[n - 1]!));
    // Reste : ce qu'un prérequis arrête de toute façon.
    const left = situation(pack, facts({ accesses }), context({ active: ["ach-5790"] })).actions;
    assert.ok(left.every((a) => a.class !== "TO_CONFIRM"));
  });
});
