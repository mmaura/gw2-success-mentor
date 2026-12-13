import assert from "node:assert/strict";
import { test } from "node:test";
import type { ActionState } from "../../engine/src/index.ts";
import { farmSlots, slotsAt, timersAt } from "../src/app/calendar.ts";
import { activityPack, contentOf, type Activities, type RawCatalogue, type RawPack } from "../src/app/content.ts";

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

// Lot E : deux activités du minuteur du wiki, sans contribution propre.
const activities: Activities = {
  activities: {
    "act-tarir": { kind: "META_EVENT", map: 5, traits: ["EVENTS"], cycle: cycle([], [[false, 30], [true, 20], [false, 70]]), names: ["Tarir"], wiki: "Battle for Tarir", waypoint: { id: 2, code: "[&2]", coord: [1, 1] } },
    "act-shatterer": { kind: "WORLD_BOSS", map: 5, traits: ["EVENTS"], cycle: cycle([], [[false, 60], [true, 15], [false, 45]]), names: ["The Shatterer"], wiki: "The Shatterer" },
  },
};
const farming = contentOf([guide], catalogue, {}, "fr", undefined, { data: activities, texts: { "activities.act-tarir.title": "Bataille de Tarir", "waypoints.2.title": "Près" } });
const state = (action: string, gains: string[]): ActionState => ({ action, gains: gains.map((objective) => ({ objective })) } as unknown as ActionState);

test("activités : pack du moteur, titre traduit sinon nom du wiki, point de passage seulement avec position", () => {
  assert.equal(farming.pack.events["act-tarir"]?.confidence, "PROBABLE");
  assert.equal(farming.pack.actions["act-shatterer"]?.type, "WORLD_BOSS");
  assert.deepEqual((farming.pack.locations["place:act-tarir"] as { waypoints?: number[] } | undefined)?.waypoints, [2]);
  assert.equal((farming.pack.locations["place:act-shatterer"] as { waypoints?: number[] } | undefined)?.waypoints, undefined);
  assert.deepEqual(Object.keys(farming.activities ?? {}).sort(), ["act-shatterer", "act-tarir"]);
  assert.equal(farming.texts["waypoints.2.title"], "Près");
});

test("activités : un titre partagé par plusieurs cartes porte le nom de la carte", () => {
  const twin = { activities: { "act-a-5": { ...activities.activities["act-shatterer"]! }, "act-a-6": { ...activities.activities["act-shatterer"]!, map: 6 }, ...activities.activities } } as Activities;
  const texts = { "maps.5.title": "Plaines", "maps.6.title": "Collines", "activities.act-tarir.title": "Bataille de Tarir", "maps.7.title": "Inutile" };
  const pack = activityPack(twin, texts, "fr");
  const words = pack.texts["fr"] as Record<string, string>;
  assert.equal(words["actions.act-a-5.title"], "The Shatterer (Plaines)");
  assert.equal(words["actions.act-a-6.title"], "The Shatterer (Collines)");
  assert.equal(words["actions.act-tarir.title"], "Bataille de Tarir");
});

test("fractale : sans horaire ni place en Farm, ses quotidiennes prennent son lieu", () => {
  const data = { activities: { "act-fractal-x": { kind: "FRACTAL", map: 5, traits: [], names: ["X Fractal"], wiki: "X Fractal", scales: [1], actions: ["cat-9"] } } } as Activities;
  const pack = activityPack(data, {}, "fr", { "cat-9": { type: "OTHER", contributes: [{ objective: "ach-9", amount: 1 }] } });
  assert.equal(pack.events["act-fractal-x"], undefined);
  assert.equal((pack.actions["act-fractal-x"] as { location?: string }).location, "place:act-fractal-x");
  assert.equal((pack.actions["cat-9"] as { location?: string; type?: string }).location, "place:act-fractal-x");
  assert.equal((pack.actions["cat-9"] as { type?: string }).type, "OTHER");
});

test("mode Farm : récompenses garanties nommées dans la langue si l'objet est connu, sinon par le wiki", () => {
  const rewarded = { activities: { "act-tarir": { ...activities.activities["act-tarir"]!, rewards: [{ name: "Bag of Gear", item: 7, qty: "1-5" }, { name: "Chest", qty: "1", limit: "DAY" as const }] } } };
  const content = contentOf([guide], catalogue, {}, "fr", undefined, { data: rewarded, texts: { "items.7.title": "Sac d'équipement" } });
  const tarir = farmSlots(content, [], at("00:40")).find((s) => s.event === "act-tarir");
  assert.deepEqual(tarir?.rewards, [{ name: "Sac d'équipement", qty: "1-5" }, { name: "Chest", qty: "1", limit: "DAY" }]);
});

test("« Dans l'heure » ignore une activité qui ne fait avancer aucun objectif ; le mode Farm la montre", () => {
  assert.deepEqual(slotsAt(farming, at("00:40")).map((s) => s.event), ["dragon"]);
  const slots = farmSlots(farming, [], at("00:40"));
  assert.deepEqual(slots.map((s) => [s.event, s.name, s.running]), [["act-tarir", "Bataille de Tarir", true], ["act-shatterer", "The Shatterer", false]]);
});

test("mode Farm : à heure égale, l'activité qui remplit le plus d'objectifs en passant d'abord", () => {
  const tied = { activities: { a: { ...activities.activities["act-shatterer"]! }, b: { ...activities.activities["act-shatterer"]! } } };
  const both = contentOf([], catalogue, {}, "fr", undefined, { data: tied, texts: {} });
  assert.deepEqual(farmSlots(both, [state("b", ["x", "y"]), state("a", ["x"])], at("00:40")).map((s) => s.event), ["b", "a"]);
  assert.deepEqual(farmSlots(both, [], at("00:40")).map((s) => s.event), ["a", "b"]);
});

test("Horaires : toutes les activités à horaire, par type, même sans objectif servi ; pas les événements des guides", () => {
  const groups = timersAt(farming, at("00:40"));
  assert.deepEqual(groups.map((g) => [g.kind, g.slots.map((s) => [s.event, s.running])]), [
    ["WORLD_BOSS", [["act-shatterer", false]]],
    ["META_EVENT", [["act-tarir", true]]],
  ]);
  assert.equal(groups[1]!.slots[0]!.name, "Bataille de Tarir");
  assert.deepEqual(timersAt(content, at("00:40")), []);
});

test("filtres : famille de chaque action ou créneau, familles décochées refusées sans fin", async () => {
  const { familyOf, hiddenRefusals } = await import("../src/app/filters.ts");
  const S = await import("../src/app/state.ts");
  assert.deepEqual(["act-tarir", "act-shatterer", "boss", "loose"].map((id) => familyOf(farming, id)), ["META_EVENT", "WORLD_BOSS", "EVENT", "EVENT"]);
  assert.equal(familyOf(farming, "inconnue"), "OTHER");
  assert.deepEqual(slotsAt(farming, at("01:35")).map((s) => [s.event, s.family]), [["boss", "EVENT"]]);
  assert.deepEqual(hiddenRefusals(farming, ["WORLD_BOSS"]), [{ action: "act-shatterer", until: null }]);
  assert.deepEqual(hiddenRefusals(farming), []);
  const off = S.toggleFamily(S.initial(), "WORLD_BOSS");
  assert.deepEqual(off.saved.hidden, ["WORLD_BOSS"]);
  assert.deepEqual(S.toggleFamily(off, "WORLD_BOSS").saved.hidden, []);
  assert.ok(S.contextOf(farming, off, at("01:35")).refusals?.some((r) => r.action === "act-shatterer" && r.until === null));
  assert.equal(S.toggleRunning(S.initial()).saved.running, true);
});

test("chambre forte « tel world boss ou événements » : un autre world boss ne compte pas (D100)", async () => {
  const { fillers } = await import("../src/app/vault.ts");
  const clauses = [{ kinds: ["WORLD_BOSS"], target: "X", activities: ["boss"], whole: true }, { traits: ["EVENTS"], maps: [5] }];
  assert.deepEqual(fillers(farming, clauses).filter((id) => id.startsWith("act-")), ["act-tarir"]);
  assert.deepEqual(fillers(farming, [{ traits: ["EVENTS"], maps: [5] }]).filter((id) => id.startsWith("act-")).sort(), ["act-shatterer", "act-tarir"]);
});

test("icônes de famille et d'objectif, tirées du jeu", async () => {
  const { familyIcon, objectiveIcon } = await import("../src/app/view.ts");
  const icons = { ...farming, icons: { meta_event: "M/1", world_boss: "W/2", achievement_points: "A/3", meta_achievement: "H/4" } };
  assert.match(familyIcon(icons, "META_EVENT")!, /M\/1\.png$/);
  assert.match(familyIcon(icons, "WORLD_BOSS")!, /W\/2\.png$/);
  assert.equal(familyIcon(icons, "CONVERGENCE"), undefined);
  const metas = { ...icons, pack: { ...icons.pack, objectives: { m: { tiers: [1], validation: "c", members: ["a"] }, a: { tiers: [1], validation: "c" } } } } as typeof icons;
  assert.match(objectiveIcon(metas, "m")!, /H\/4\.png$/);
  assert.match(objectiveIcon(metas, "a")!, /A\/3\.png$/);
});
