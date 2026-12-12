import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { situation, type Facts } from "../src/index.ts";
import { periodAt } from "../src/schedule.ts";
import { action, at, context, facts, objective, one, pack, progress } from "./helpers.ts";

// Quotidien remis à 00:00 UTC, qui rapporte de l'or ; « goal » reste le seul objectif actif.
const daily = (over: object = {}) => objective(10, { reset: { period: "DAY", at: "00:00" }, values: { coins: [500] }, ...over });
const world = (over: object = {}) => pack({ objectives: { goal: objective(1), d: daily(over) }, actions: { act: action(["goal"]), da: action(["d"]) } });
const offers = (listed: boolean, when = "2026-12-11T08:00"): NonNullable<Facts["offers"]> => ({ at: at(when), listed: { d: listed } });
const proposed = (f: Facts, goal?: string) => situation(world(), f, context(goal ? { goal: { value: goal, prefer: "NOW" } } : {})).actions.some((a) => a.action === "da");

describe("périodes", () => {
  test("semaine : du lundi 07:30 UTC au lundi suivant", () => {
    const w = periodAt("WEEK", "MON 07:30", at("2026-12-11T18:58"));
    assert.deepEqual([w.from, w.until], [at("2026-12-07T07:30"), at("2026-12-14T07:30")]);
    assert.equal(periodAt("WEEK", "MON 07:30", at("2026-12-07T07:00")).from, at("2026-11-30T07:30"));
  });
});

describe("quotidiens (D81)", () => {
  test("au programme et rapportant selon le but : proposé", () => {
    assert.equal(proposed(facts({ offers: offers(true) }), "coins"), true);
    assert.equal(proposed(facts({ offers: offers(true) })), true, "« tout » : n'importe quelle valeur");
  });

  test("ne rapporte rien selon le but : pas proposé d'office", () => {
    assert.equal(proposed(facts({ offers: offers(true) }), "points"), false);
  });

  test("hors programme : pas proposé ; favori, bloqué jusqu'à la remise", () => {
    assert.equal(proposed(facts({ offers: offers(false) }), "coins"), false);
    const a = one(world(), facts({ offers: offers(false) }), context({ favorites: ["d"] }), "da");
    assert.equal(a.class, "BLOCKED");
    assert.deepEqual(a.reasons[0], { code: "NOT_OFFERED", until: at("2026-12-12T00:00") });
  });

  test("programme d'hier ou absent : inconnu, jamais proposé d'office", () => {
    assert.equal(proposed(facts({ offers: offers(true, "2026-12-10T23:00") }), "coins"), false);
    const a = one(world(), facts(), context({ favorites: ["d"] }), "da");
    assert.equal(a.class, "UNCERTAIN");
    assert.deepEqual(a.reasons, [{ code: "OFFER_UNKNOWN" }]);
  });

  test("fait aujourd'hui : plus proposé ; fait avant la remise : à refaire", () => {
    const today: Facts = facts({ offers: offers(true), reading: { at: at("2026-12-11T12:00"), progress: { d: progress(10, true) } } });
    assert.equal(proposed(today, "coins"), false);
    const yesterday: Facts = { ...today, reading: { at: at("2026-12-10T22:00"), progress: { d: progress(10, true) } } };
    assert.equal(proposed(yesterday, "coins"), true);
    assert.equal(situation(world(), yesterday, context()).objectives.get("d")?.current, 0);
  });

});

describe("festivals (D83)", () => {
  const festive = (windows: [string, string][]) =>
    pack({ objectives: { goal: objective(1), d: daily({ festival: "fest" }) }, actions: { act: action(["goal"]), da: action(["d"]) }, festivals: { fest: { windows } } });
  const ready = (windows: [string, string][]) => situation(festive(windows), facts({ offers: offers(true) }), context()).actions.some((a) => a.action === "da");

  test("ouvert : proposé comme les autres quotidiens", () => assert.equal(ready([["2026-12-08", "2027-01-05"]]), true));

  test("désactivé par le joueur : plus proposé d'office (D88)", () => {
    const off = situation(festive([["2026-12-08", "2027-01-05"]]), facts({ offers: offers(true) }), context({ festivalsOff: ["fest"] }));
    assert.equal(off.actions.some((a) => a.action === "da"), false);
  });

  test("fermé : visible en favori, bloqué jusqu'à la prochaine ouverture connue", () => {
    assert.equal(ready([["2026-10-13", "2026-11-03"]]), false);
    const a = one(festive([["2026-10-13", "2026-11-03"], ["2027-10-12", "2027-11-02"]]), facts({ offers: offers(true) }), context({ favorites: ["d"] }), "da");
    assert.deepEqual([a.class, a.reasons[0]], ["BLOCKED", { code: "FESTIVAL_CLOSED", until: at("2027-10-12T00:00") }]);
  });

  test("jour d'ouverture ou de fermeture, ou aucune date : inconnu, réserve", () => {
    for (const windows of [[["2026-12-11", "2027-01-05"]], [["2026-11-20", "2026-12-11"]], []] as [string, string][][]) {
      assert.equal(ready(windows), false);
      const a = one(festive(windows), facts({ offers: offers(true) }), context({ favorites: ["d"] }), "da");
      assert.deepEqual([a.class, a.reasons], ["UNCERTAIN", [{ code: "FESTIVAL_UNKNOWN" }]]);
    }
  });
});
