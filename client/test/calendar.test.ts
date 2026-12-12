import assert from "node:assert/strict";
import { test } from "node:test";
import { slotsAt } from "../src/app/calendar.ts";
import { contentOf, type RawCatalogue, type RawPack } from "../src/app/content.ts";

const base = { format: 1, validations: {}, unlocks: {}, locations: {}, events: {}, waypoints: {}, objectives: {}, actions: {} };
const cycle = (lead: [boolean, number][], pattern: [boolean, number][]) => ({
  lead: lead.map(([open, minutes]) => ({ open, minutes })),
  pattern: pattern.map(([open, minutes]) => ({ open, minutes })),
});
const guide = {
  ...base,
  events: {
    // 00:00–00:15 UTC, toutes les deux heures.
    boss: { availability: "RECURRING", confidence: "VERIFIED", cycle: cycle([], [[true, 15], [false, 105]]), location: "here" },
    // 01:00–01:20 UTC, toutes les deux heures.
    dragon: { availability: "RECURRING", confidence: "PROBABLE", cycle: cycle([], [[false, 60], [true, 20], [false, 40]]), location: "nowhere" },
    // 05:00–05:10 UTC, une fois par jour.
    late: { availability: "SCHEDULED", cycle: cycle([[false, 300], [true, 10]], []), location: "here" },
    loose: { availability: "VARIABLE", location: "here" },
  },
  locations: { here: { kind: "POINT", map: 5, waypoints: [1, 2], coord: [0, 0] } },
  waypoints: { 1: { code: "[&1]", coord: [9, 9] }, 2: { code: "[&2]", coord: [1, 1] } },
  texts: { fr: { "events.boss.title": "Boss", "events.dragon.title": "Dragon", "maps.5.title": "Carte", "waypoints.1.title": "Loin", "waypoints.2.title": "Près" } },
} as unknown as RawPack;
const catalogue = { ...base, categories: {}, groups: {}, items: {}, icons: {} } as unknown as RawCatalogue;
const content = contentOf([guide], catalogue, {}, "fr");
const at = (time: string): number => Date.parse(`2026-12-11T${time}Z`);

test("en cours, puis ce qui ouvre dans l'heure ; ni plus tard ni sans horaire", () => {
  const slots = slotsAt(content, at("02:05"));
  assert.deepEqual(slots.map((s) => [s.event, s.running]), [["boss", true], ["dragon", false]]);
  assert.equal(slots[0]!.until, at("02:15"));
  assert.equal(slots[1]!.from, at("03:00"));
});

test("carte, point de passage le plus proche, horaire non vérifié", () => {
  const [boss, dragon] = slotsAt(content, at("02:05"));
  assert.equal(boss!.map, "Carte");
  assert.equal(boss!.waypoint?.code, "[&2]");
  assert.equal(boss!.probable, false);
  assert.equal(dragon!.map, undefined);
  assert.equal(dragon!.waypoint, undefined);
  assert.equal(dragon!.probable, true);
});

test("l'horizon est d'une heure", () => {
  assert.deepEqual(slotsAt(content, at("02:30")).map((s) => s.event), ["dragon"]);
  assert.deepEqual(slotsAt(content, at("04:00")).map((s) => s.event), ["boss", "dragon", "late"]);
});

test("succès que l'événement fait avancer", () => {
  const withActions = contentOf([{ ...guide, objectives: { "ach-1": { api: 1, tiers: [1], validation: "c" } }, validations: { c: { absent: "NOT_STARTED" } }, actions: { hit: { type: "OTHER", scope: "CHARACTER", repeat: { limit: "UNLIMITED" }, conditions: { all: [] }, contributes: [{ objective: "ach-1", amount: 1 }], event: "boss" } } } as unknown as RawPack], catalogue, {}, "fr");
  const [boss, dragon] = slotsAt(withActions, at("02:05"));
  assert.deepEqual(boss!.achievements, ["ach-1"]);
  assert.deepEqual(dragon!.achievements, []);
});
