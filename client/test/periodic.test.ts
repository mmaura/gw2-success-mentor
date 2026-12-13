import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { read, type Fetch, type Reading } from "../src/api/gw2.ts";
import { contentOf, type RawCatalogue } from "../src/app/content.ts";
import * as S from "../src/app/state.ts";
import { chestBy, festivalOf, festivalsNow, gainsOf } from "../src/app/view.ts";

const NOW = Date.parse("2026-12-11T18:00Z");
const reset = { period: "DAY", at: "00:00" };
const objective = (api: number, over: object = {}) => ({ api, tiers: [1], validation: "c", dormant: true, ...over });
const catalogue = {
  format: 1, validations: { c: { absent: "NOT_STARTED" } }, unlocks: {}, locations: {}, events: {}, waypoints: {},
  objectives: {
    // Quotidien : 100 pièces données et un coffre estimé à 400 (D82).
    "ach-6": objective(6, { category: 4, reset, values: { coins: [500] }, rewards: [{ type: "Coins", count: 100 }, { type: "Item", id: 9, count: 1 }], estimated: { coins: 400, items: [9] } }),
    "ach-7": objective(7, { category: 8, reset, festival: "fest" }),
    "ach-8": objective(8, { reset }),
  },
  actions: { "cat-6": { type: "OTHER", scope: "CHARACTER", repeat: { limit: "UNLIMITED" }, conditions: { all: [] }, contributes: [{ objective: "ach-6", amount: 1 }], guide: false } },
  festivals: { fest: { windows: [["2026-10-13", "2026-11-03"], ["2027-10-12", "2027-11-02"]] } },
  categories: { 4: { group: "g", order: 0, icon: "A/1" }, 8: { group: "g", order: 1, icon: "A/2" } }, groups: { g: { order: 0 } }, items: { 9: { icon: "EF/9" } }, icons: {},
} as unknown as RawCatalogue;
const content = contentOf([], catalogue, { "items.9.title": "Coffre de minerai", "festivals.fest.title": "Halloween" }, "fr");
const reading = (over: Partial<Reading> = {}): Reading => ({ at: NOW, account: "acc", achievements: [], masteries: [], characters: [], quests: {}, ...over });

describe("programme du jour (D81)", () => {
  test("catégories à lire : celles des quotidiens et hebdomadaires, festivals compris", () => assert.deepEqual(content.offered, [4, 8]));

  test("faits : au programme ou non ; sans programme lu, inconnu", () => {
    const offers = (r: Reading) => S.factsOf(content, S.initial().saved, r).offers;
    assert.deepEqual(offers(reading({ offers: { 4: [6] } })), { at: NOW, listed: { "ach-6": true } });
    assert.deepEqual(offers(reading({ offers: { 4: [5] } })), { at: NOW, listed: { "ach-6": false } });
    assert.equal(offers(reading()), undefined);
  });

  const fake = (fail: boolean): { fetch: Fetch; seen: { path: string; token: string | null }[] } => {
    const seen: { path: string; token: string | null }[] = [];
    const replies: Record<string, unknown> = {
      "/v2/account": { id: "acc" }, "/v2/account/achievements": [], "/v2/account/masteries": [], "/v2/characters": [],
      "/v2/achievements/categories": [{ id: 4, achievements: [{ id: 6 }, { id: 3 }] }],
    };
    const fetch: Fetch = async (raw) => {
      const url = new URL(raw);
      seen.push({ path: url.pathname, token: url.searchParams.get("access_token") });
      if (fail && url.pathname === "/v2/achievements/categories") return new Response("{}", { status: 503 });
      return new Response(JSON.stringify(replies[url.pathname]), { status: 200 });
    };
    return { fetch, seen };
  };
  const token = { value: "sub", expires: NOW + 20 * 86_400_000 };

  test("lu sans jeton, avec la lecture du compte", async () => {
    const { fetch, seen } = fake(false);
    const { reading: r } = await read(fetch, "KEY", token, undefined, undefined, NOW, [4]);
    assert.deepEqual(r.offers, { 4: [6, 3] });
    assert.deepEqual(seen.filter((x) => x.path === "/v2/achievements/categories").map((x) => x.token), [null]);
  });

  test("programme illisible : la lecture du compte réussit quand même, sans programme", async () => {
    const { reading: r } = await read(fake(true).fetch, "KEY", token, undefined, undefined, NOW, [4]);
    assert.equal(r.offers, undefined);
    assert.equal(r.account, "acc");
  });
});

describe("or estimé d'un coffre (D82)", () => {
  test("séparé des pièces données, avec le coffre d'où il vient", () => {
    assert.deepEqual(gainsOf(content, ["ach-6"]).map((g) => [g.short, g.sale, g.chest]), [["1", false, undefined], ["4", false, "9"]]);
    assert.match(gainsOf(content, ["ach-6"])[1]!.text, /Coffre de minerai/);
  });
  test("gain d'une action : le coffre est retrouvé", () => assert.deepEqual(chestBy(content, "cat-6", 500), { id: "9", name: "Coffre de minerai" }));
});

describe("festivals (D83)", () => {
  test("désactivé hors de ses dates, avec la prochaine ouverture ; rien hors festival", () => {
    assert.deepEqual(festivalOf(content, "ach-7", NOW), { text: "Halloween : désactivé jusqu'au 12 octobre", closed: true });
    assert.deepEqual(festivalOf(content, "ach-7", Date.parse("2026-10-20T12:00Z")), { text: "Halloween : ouvert jusqu'au 3 novembre", closed: false });
    assert.equal(festivalOf(content, "ach-6", NOW), undefined);
  });
});

describe("mode Routine (D88)", () => {
  const listed = { "ach-6": true, "ach-7": true, "ach-8": false };
  const routine = (over: Partial<S.Saved> = {}) => S.focusOf(content, { ...S.initial().saved, mode: "routine", ...over }, listed);
  test("périodiques au programme seulement", () => assert.deepEqual(routine(), ["ach-6", "ach-7"]));
  test("festival désactivé : ses quotidiens sortent de la routine et ne sont plus proposés", () => {
    assert.deepEqual(routine({ festivalsOff: ["fest"] }), ["ach-6"]);
    assert.deepEqual(S.contextOf(content, S.toggleFestival(S.initial(), "fest"), NOW).festivalsOff, ["fest"]);
    assert.equal(S.contextOf(content, S.toggleFestival(S.toggleFestival(S.initial(), "fest"), "fest"), NOW).festivalsOff, undefined);
  });
  test("festival fermé ou sans dates : hors de la routine (D99)", () => {
    const saved = { ...S.initial().saved, mode: "routine" as const };
    assert.deepEqual(S.focusOf(content, saved, listed, NOW), ["ach-6"]);
    assert.deepEqual(S.focusOf(content, saved, listed, Date.parse("2026-10-20T12:00Z")), ["ach-6", "ach-7"]);
    const undated = { ...content, pack: { ...content.pack, festivals: { fest: { windows: [] } } } };
    assert.deepEqual(S.focusOf(undated, saved, listed, NOW), ["ach-6"]);
    assert.deepEqual(festivalsNow(undated, NOW), []);
  });
  test("rangs : chambre forte quotidienne, puis hebdomadaire, puis les autres (D99)", () => {
    const week = { period: "WEEK", at: "MON 07:30" } as const;
    const pack = { ...content.pack, objectives: { ...content.pack.objectives, "wv-1": { tiers: [1], validation: "wv-api", reset: { period: "DAY", at: "00:00" } }, "wv-2": { tiers: [1], validation: "wv-api", reset: week } } } as typeof content.pack;
    const saved = { ...S.initial().saved, mode: "routine" as const };
    assert.deepEqual(S.priorityOf({ ...content, pack }, saved, ["ach-6", "wv-2", "wv-1"]), { "ach-6": 2, "wv-2": 1, "wv-1": 0 });
    assert.deepEqual(S.priorityOf(content, { ...saved, mode: "objective" }, ["ach-6"]), {});
  });
});
