/** Pack réel compilé ; ignoré tant que `dist/` n'existe pas (builder/README.md). */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { asPack, situation } from "../src/index.ts";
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
  test("tous les horaires se calculent à toute heure", () => {
    for (let h = 0; h < 24; h++) run(load(), NOW + h * 3_600_000);
  });
});
