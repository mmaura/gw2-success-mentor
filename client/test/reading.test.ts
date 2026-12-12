/** Lecture du compte (D89) : blocs datés, cadences, état affiché, nouveautés. */
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { read, type Fetch, type Reading, type VaultReading } from "../src/api/gw2.ts";
import { contentOf, type RawCatalogue, type Vault } from "../src/app/content.ts";
import { newsOf } from "../src/app/journal.ts";
import * as S from "../src/app/state.ts";
import { vaultFacts, withVault } from "../src/app/vault.ts";

const MIN = 60_000;
const NOW = Date.parse("2026-12-11T18:00Z");
const MIDNIGHT = Date.parse("2026-12-12T00:00Z");
const catalogue = {
  format: 1, validations: { c: { absent: "NOT_STARTED" } }, unlocks: {}, locations: {}, events: {}, waypoints: {},
  objectives: { "ach-6": { api: 6, tiers: [1], validation: "c", dormant: true, category: 4, reset: { period: "DAY", at: "00:00" } } },
  actions: {}, categories: { 4: { group: "g", order: 0, icon: "A/1" } }, groups: { g: { order: 0 } }, items: {}, icons: {},
} as unknown as RawCatalogue;
const data: Vault = {
  season: { start: "2026-01-01T00:00:00Z", end: "2027-01-01T00:00:00Z" },
  currency: { id: 63, icon: "AC/63" },
  resets: { daily: { period: "DAY", at: "00:00" }, weekly: { period: "WEEK", at: "MON 07:30" } },
  objectives: { "wv-1": { api: 1, track: "PvE", acclaim: 10 } }, listings: {}, items: {},
};
const content = contentOf([], catalogue, {}, "fr", { data, texts: {} });
const vault = (current = 1): VaultReading => ({
  daily: { objectives: [{ id: 1, current, complete: 3, claimed: false }] }, weekly: { objectives: [] }, special: { objectives: [] }, listings: [],
});
const reading = (over: Partial<Reading> = {}): Reading => ({ at: NOW, account: "acc", achievements: [], masteries: [], characters: [], quests: {}, ...over });
const saved = S.initial().saved;

describe("blocs datés", () => {
  const replies: Record<string, unknown> = {
    "/v2/account": { id: "acc" }, "/v2/account/achievements": [], "/v2/account/masteries": [], "/v2/characters": [],
    "/v2/achievements/categories": [{ id: 4, achievements: [{ id: 6 }] }],
    "/v2/account/wizardsvault/daily": { objectives: [{ id: 1, progress_current: 2, progress_complete: 3, claimed: false }] },
    "/v2/account/wizardsvault/weekly": { objectives: [] }, "/v2/account/wizardsvault/special": { objectives: [] },
    "/v2/account/wizardsvault/listings": [], "/v2/account/wallet": [],
  };
  const fake = (down: string[] = []): { fetch: Fetch; paths: string[] } => {
    const paths: string[] = [];
    const fetch: Fetch = async (raw) => {
      const path = new URL(raw).pathname;
      paths.push(path);
      return down.some((d) => path.startsWith(d)) ? new Response("{}", { status: 503 }) : new Response(JSON.stringify(replies[path]), { status: 200 });
    };
    return { fetch, paths };
  };
  const token = { value: "sub", expires: NOW + 20 * 86_400_000 };
  const before = reading({ at: NOW - 10 * MIN, vault: vault(1), offers: { 4: [6] } });

  test("chambre forte en panne : l'ancienne reste, avec son heure", async () => {
    const { reading: r } = await read(fake(["/v2/account/wizardsvault"]).fetch, "k", token, undefined, before, NOW, [], 63);
    assert.deepEqual([r.at, r.vault, r.vaultAt], [NOW, vault(1), NOW - 10 * MIN]);
  });
  test("chambre forte lue : datée de la lecture", async () => {
    const { reading: r } = await read(fake().fetch, "k", token, undefined, before, NOW, [], 63);
    assert.deepEqual([r.vault?.daily.objectives[0]?.current, r.vaultAt], [2, NOW]);
  });
  test("autre compte : rien n'est gardé", async () => {
    const { reading: r } = await read(fake(["/v2/account/wizardsvault"]).fetch, "k", token, undefined, { ...before, account: "x" }, NOW, [], 63);
    assert.equal(r.vault, undefined);
  });
  test("programme : relu seulement après une remise", async () => {
    const same = fake();
    const kept = (await read(same.fetch, "k", token, undefined, before, NOW, [4], undefined, NOW - 60 * MIN)).reading;
    assert.equal(same.paths.includes("/v2/achievements/categories"), false);
    assert.deepEqual([kept.offers, kept.offersAt], [{ 4: [6] }, NOW - 10 * MIN]);
    const after = fake();
    const fresh = (await read(after.fetch, "k", token, undefined, before, NOW, [4], undefined, NOW - 5 * MIN)).reading;
    assert.deepEqual([after.paths.includes("/v2/achievements/categories"), fresh.offersAt], [true, NOW]);
  });
  test("programme en panne : l'ancien reste, avec son heure", async () => {
    const { reading: r } = await read(fake(["/v2/achievements/categories"]).fetch, "k", token, undefined, before, NOW, [4], undefined, NOW - 5 * MIN);
    assert.deepEqual([r.offers, r.offersAt], [{ 4: [6] }, NOW - 10 * MIN]);
  });
});

describe("faits d'un bloc ancien", () => {
  test("programme lu avant la remise : inconnu", () => {
    const r = reading({ at: MIDNIGHT + 5 * MIN, offers: { 4: [6] }, offersAt: MIDNIGHT - 5 * MIN });
    assert.deepEqual(S.factsOf(content, saved, r, MIDNIGHT + 6 * MIN).offers?.listed, {});
    assert.deepEqual(S.factsOf(content, saved, { ...r, offersAt: MIDNIGHT + MIN }, MIDNIGHT + 6 * MIN).offers?.listed, { "ach-6": true });
  });
  test("chambre forte lue avant la remise : ne compte plus pour la période", () => {
    const r = reading({ at: MIDNIGHT + 5 * MIN, vault: vault(), vaultAt: MIDNIGHT - 5 * MIN });
    const c = withVault(content, r);
    assert.deepEqual(vaultFacts(c, r, MIDNIGHT + 6 * MIN), { progress: {}, listed: {} });
    assert.deepEqual(vaultFacts(c, { ...r, vaultAt: MIDNIGHT + MIN }, MIDNIGHT + 6 * MIN).listed, { "wv-1": true });
  });
});

describe("cadences", () => {
  const r = reading();
  const due = (now: number, tried = NOW, gap?: number, s = saved, x = r) => S.readingDue(content, s, x, tried, now, gap);
  test("toutes les 5 min ; au retour sur la page, après 2 min", () => {
    assert.deepEqual([4, 5].map((m) => due(NOW + m * MIN)), [false, true]);
    assert.deepEqual([1, 2].map((m) => due(NOW + m * MIN, NOW, S.BACK)), [false, true]);
  });
  test("un essai récent, même en échec, compte", () => assert.equal(due(NOW + 6 * MIN, NOW + 3 * MIN), false));
  test("2 min après une remise", () => {
    const x = reading({ at: MIDNIGHT - MIN });
    assert.deepEqual([MIDNIGHT + MIN, MIDNIGHT + 2 * MIN].map((now) => due(now, MIDNIGHT - MIN, S.EVERY, saved, x)), [false, true]);
    assert.equal(due(MIDNIGHT + 3 * MIN, MIDNIGHT + 2 * MIN, S.EVERY, saved, reading({ at: MIDNIGHT + 2 * MIN })), false);
  });
  test("après « C'est fait », une fois le délai de l'API passé", () => {
    const s = { ...saved, executions: [{ action: "a", state: "COMPLETED" as const, at: NOW + MIN }] };
    const late = reading({ at: NOW + 8 * MIN });
    assert.deepEqual([10, 12].map((m) => due(NOW + m * MIN, NOW + 8 * MIN, S.EVERY * 10, s, late)), [false, true]);
    assert.equal(due(NOW + 13 * MIN, NOW + 12 * MIN, S.EVERY * 10, s, late), false);
  });
  test("sans lecture : rien d'automatique", () => assert.equal(S.readingDue(content, saved, undefined, 0, NOW), false));
});

describe("état affiché et nouveautés", () => {
  test("récente, ancienne après 15 min ou une remise", () => {
    assert.deepEqual([NOW + 15 * MIN, NOW + 16 * MIN].map((now) => S.freshnessOf(content, reading(), now)), ["FRESH", "OLD"]);
    assert.equal(S.freshnessOf(content, reading({ at: MIDNIGHT - MIN }), MIDNIGHT + MIN), "OLD");
    assert.equal(S.freshnessOf(content, undefined, NOW), "NEVER");
  });
  test("changements et objectifs avancés ; un bloc gardé n'apprend rien", () => {
    const before = reading({ achievements: [{ id: 6, current: 0 }], vault: vault(1), vaultAt: NOW });
    const after = reading({ at: NOW + 5 * MIN, achievements: [{ id: 6, current: 1 }], vault: vault(2), vaultAt: NOW + 5 * MIN });
    assert.deepEqual(newsOf(before, after), { changes: 1, vault: 1 });
    assert.deepEqual(newsOf(before, { ...after, vaultAt: NOW }), { changes: 1, vault: 0 });
    assert.deepEqual(newsOf(undefined, after), { changes: 0, vault: 0 });
  });
});
