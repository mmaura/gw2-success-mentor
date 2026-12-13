import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { recommend } from "../../engine/src/index.ts";
import { read, type Fetch, type Reading, type VaultReading } from "../src/api/gw2.ts";
import { contentOf, type Activities, type RawCatalogue, type RawPack, type Vault } from "../src/app/content.ts";
import * as S from "../src/app/state.ts";
import { fillers, routineLeft, vaultView, withVault } from "../src/app/vault.ts";
import { cardOf, closingOf, gainsOf, leftText, outsideVault, vaultLabel, vaultSteps } from "../src/app/view.ts";

const NOW = Date.parse("2026-12-11T18:00Z");
const catalogue = {
  format: 1, validations: {}, unlocks: {}, locations: {}, events: {}, waypoints: {}, objectives: {}, actions: {},
  categories: {}, groups: {}, items: {}, icons: {},
} as unknown as RawCatalogue;
const data: Vault = {
  season: { start: "2026-01-01T00:00:00Z", end: "2027-01-01T00:00:00Z" },
  currency: { id: 63, icon: "AC/63" },
  resets: { daily: { period: "DAY", at: "00:00" }, weekly: { period: "WEEK", at: "MON 07:30" } },
  objectives: { "wv-1": { api: 1, track: "PvE", acclaim: 10 }, "wv-2": { api: 2, track: "WvW", acclaim: 50 }, "wv-3": { api: 3, track: "PvE", acclaim: 150 } },
  listings: { 1: { item: 7, count: 1, type: "Legacy", cost: 5 }, 2: { item: 8, count: 2, type: "Featured", cost: 400 }, 3: { item: 9, count: 1, type: "Normal", cost: 30 } },
  items: { 7: { icon: "IT/7" } },
};
const base = contentOf([], catalogue, {}, "fr", { data, texts: { "objectives.wv-1.title": "Terminer 3 événements", "vault.season.title": "Saison" } });
const vault = (over: Partial<VaultReading> = {}): VaultReading => ({
  daily: { objectives: [{ id: 1, current: 1, complete: 3, claimed: false }], meta: { current: 0, complete: 4, item: 99, acclaim: 20, claimed: false } },
  weekly: { objectives: [{ id: 2, current: 5, complete: 5, claimed: false }] },
  special: { objectives: [{ id: 3, current: 0, complete: 1, claimed: false }] },
  listings: [{ id: 2, purchased: 1, limit: 1 }], acclaim: 100, ...over,
});
const reading = (v: VaultReading | null = vault(), at = NOW): Reading => ({ at, account: "acc", achievements: [], masteries: [], characters: [], quests: {}, ...(v ? { vault: v } : {}) });
const decide = (r: Reading, goal?: S.GoalName, now = NOW) => {
  const content = withVault(base, r);
  const state = goal ? S.playMode(S.playFor(S.initial(), goal), "rewards") : S.initial();
  return { content, result: recommend(content.pack, S.factsOf(content, state.saved, r), S.contextOf(content, state, now)) };
};

describe("chambre forte du sorcier", () => {
  test("seuls les quotidiens et hebdomadaires attribués entrent dans le moteur, avec leur remise", () => {
    const { pack } = withVault(base, reading());
    assert.deepEqual(pack.objectives["wv-1"], { tiers: [3], validation: "wv-api", values: { acclaim: [10] }, reset: { period: "DAY", at: "00:00" } });
    assert.equal(pack.objectives["wv-2"]?.reset?.period, "WEEK");
    assert.equal(pack.objectives["wv-3"], undefined);
    assert.equal(pack.actions["wv-1"]?.guide, false);
    assert.equal(withVault(base, reading(null)).pack.objectives["wv-1"], undefined);
  });

  test("proposé selon le but « tout » ; achevé, il ne l'est plus ; écarté par le but « points »", () => {
    const actions = (r: Reading, goal?: S.GoalName) => decide(r, goal).result.situation.actions.map((a) => a.action);
    assert.ok(actions(reading()).includes("wv-1"));
    assert.ok(!actions(reading()).includes("wv-2"));
    assert.ok(!actions(reading(), "points").includes("wv-1"));
  });

  test("après la remise, une lecture antérieure ne propose rien", () => {
    const r = reading(vault(), Date.parse("2026-12-10T18:00Z"));
    assert.ok(!decide(r).result.situation.actions.some((a) => a.action === "wv-1"));
  });

  test("carte et gain : avancement, nom de la chambre forte, Acclamations", () => {
    const { content, result } = decide(reading());
    const card = cardOf(content, result.situation.objectives, "wv-1");
    assert.equal(card.progress, "1/3");
    assert.equal(card.category, "Chambre forte du sorcier · quotidien");
    assert.equal(vaultLabel(content, "wv-2"), "Chambre forte du sorcier · hebdomadaire");
    assert.equal(vaultLabel(content, "ach-1"), undefined);
    const steps = vaultSteps(content, result.situation.objectives, ["wv-2", "wv-1"]);
    assert.deepEqual(steps.map((x) => [x.id, x.from, x.to, x.target, x.done]), [["wv-1", 1, 2, 3, false], ["wv-2", 5, 5, 5, true]]);
    assert.equal(steps[0]!.acclaim, 10);
    assert.equal(steps[0]!.label, "Chambre forte du sorcier · quotidien");
    assert.deepEqual(outsideVault(content, ["wv-1", "ach-1"]), ["ach-1"]);
    assert.deepEqual(gainsOf(content, ["wv-1"]).map((g) => [g.short, g.icon]), [["10", "acclaim"]]);
    assert.equal(content.icons.acclaim, "AC/63");
  });

  test("vue : états, récompenses en vedette d'abord, abordables selon solde et limite", () => {
    const view = vaultView(base, reading())!;
    assert.deepEqual(view.tracks.daily.lines.map((l) => l.state), ["TODO"]);
    assert.deepEqual(view.tracks.weekly.lines.map((l) => l.state), ["CLAIM"]);
    assert.equal(view.tracks.daily.meta?.acclaim, 20);
    assert.deepEqual(view.shop.map((x) => [x.id, x.affordable]), [["2", false], ["3", true], ["1", true]]);
    const { acclaim: _, ...poor } = vault();
    assert.equal(vaultView(base, reading(poor))!.shop[0]!.affordable, undefined);
    assert.equal(vaultView(base, reading(null)), undefined);
  });
});

describe("lecture de la chambre forte", () => {
  const replies: Record<string, unknown> = {
    "/v2/account": { id: "acc" }, "/v2/account/achievements": [], "/v2/account/masteries": [], "/v2/characters": [],
    "/v2/account/wizardsvault/daily": {
      meta_progress_current: 2, meta_progress_complete: 4, meta_reward_item_id: 99, meta_reward_astral: 20, meta_reward_claimed: false,
      objectives: [{ id: 1, title: "x", track: "PvE", acclaim: 10, progress_current: 1, progress_complete: 3, claimed: false }],
    },
    "/v2/account/wizardsvault/weekly": { objectives: [] },
    "/v2/account/wizardsvault/special": { objectives: [{ id: 3, progress_current: 1, progress_complete: 1, claimed: true }] },
    "/v2/account/wizardsvault/listings": [{ id: 2, item_id: 8, cost: 400, purchased: 1, purchase_limit: 1 }, { id: 1, item_id: 7, cost: 5 }],
    "/v2/account/wallet": [{ id: 1, value: 5 }, { id: 63, value: 1234 }],
  };
  const fake = (over: Record<string, number> = {}): Fetch => async (raw) => {
    const path = new URL(raw).pathname;
    if (over[path]) return new Response("{}", { status: over[path] });
    return new Response(JSON.stringify(replies[path]), { status: 200 });
  };
  const token = { value: "sub", expires: NOW + 20 * 86_400_000 };
  const get = async (over?: Record<string, number>, currency: number | null = 63) => (await read(fake(over), "k", token, undefined, undefined, NOW, [], currency ?? undefined)).reading.vault;

  test("objectifs, série, achats et solde", async () => {
    assert.deepEqual(await get(), {
      daily: { objectives: [{ id: 1, current: 1, complete: 3, claimed: false }], meta: { current: 2, complete: 4, claimed: false, item: 99, acclaim: 20 } },
      weekly: { objectives: [] },
      special: { objectives: [{ id: 3, current: 1, complete: 1, claimed: true }] },
      listings: [{ id: 2, purchased: 1, limit: 1 }, { id: 1, purchased: 0 }],
      acclaim: 1234,
    });
  });

  test("sans le droit wallet : solde absent ; chambre forte illisible : absente, sans échec ; non publiée : non lue", async () => {
    assert.equal((await get({ "/v2/account/wallet": 403 }))?.acclaim, undefined);
    assert.equal(await get({ "/v2/account/wizardsvault/weekly": 503 }), undefined);
    assert.equal(await get({}, null), undefined);
  });
});

describe("en passant : actions des guides (lot D)", () => {
  const guide = {
    format: 1, validations: { c: { absent: "NOT_STARTED" } }, unlocks: {}, events: {}, waypoints: {},
    locations: { here: { kind: "POINT", map: 5 }, there: { kind: "POINT", map: 6 } },
    objectives: { "ach-1": { api: 1, tiers: [1], validation: "c" } },
    actions: {
      fight: { type: "EVENT", scope: "CHARACTER", repeat: { limit: "UNLIMITED" }, conditions: { all: [] }, contributes: [{ objective: "ach-1", amount: 1 }], location: "here" },
      far: { type: "EVENT", scope: "CHARACTER", repeat: { limit: "UNLIMITED" }, conditions: { all: [] }, contributes: [{ objective: "ach-1", amount: 1 }], location: "there" },
      talk: { type: "TALK", scope: "CHARACTER", repeat: { limit: "UNLIMITED" }, conditions: { all: [] }, contributes: [{ objective: "ach-1", amount: 1 }], location: "here" },
    },
    texts: { fr: {} },
  } as unknown as RawPack;
  const matched: Vault = {
    ...data, types: { EVENT: ["EVENTS"] },
    objectives: { ...data.objectives, "wv-1": { ...data.objectives["wv-1"]!, match: [{ traits: ["EVENTS"], maps: [5] }] } },
  };
  const content = contentOf([guide], catalogue, {}, "fr", { data: matched, texts: {} });
  test("type et carte : seules les actions qui satisfont une clause", () => assert.deepEqual(fillers(content, matched.objectives["wv-1"]!.match!), ["fight"]));
  test("partout, ou sorte d'activité : en attente des activités", () => {
    assert.deepEqual(fillers(content, [{}]), []);
    assert.deepEqual(fillers(content, [{ kinds: ["FRACTAL"] }]), []);
  });
  test("l'objectif attribué s'ajoute à l'action, qui le remplit en passant", () => {
    const c = withVault(content, reading());
    assert.deepEqual(c.pack.actions.fight!.contributes.map((x) => x.objective), ["ach-1", "wv-1"]);
    assert.deepEqual(c.pack.actions.far!.contributes.map((x) => x.objective), ["ach-1"]);
    assert.deepEqual(c.pack.actions.fight!.contributes.at(-1), { objective: "wv-1", amount: 1 });
  });
  test("objectif d'événements : une activité compte au plus pour son méta-événement ; réclamé : plus servi (D101)", () => {
    const events: Vault = { ...matched, objectives: { ...matched.objectives, "wv-1": { ...matched.objectives["wv-1"]!, match: [{ traits: ["EVENTS"], maps: [5] }] } } };
    const acts = { activities: { fight: { kind: "META_EVENT", map: 5, traits: ["EVENTS"], names: ["F"], wiki: "F", events: 8 } } } as unknown as Activities;
    const c = withVault({ ...contentOf([guide], catalogue, {}, "fr", { data: events, texts: {} }), activities: acts.activities }, reading());
    assert.deepEqual(c.pack.actions.fight!.contributes.at(-1), { objective: "wv-1", amount: 3 }); // 8 événements, objectif de 3
    const steps = vaultSteps(c, undefined, ["fight"]);
    assert.deepEqual([steps[0]!.to, steps[0]!.upTo], [null, true]);
    const claimed = vault();
    claimed.daily.objectives[0] = { ...claimed.daily.objectives[0]!, claimed: true };
    const d = withVault({ ...contentOf([guide], catalogue, {}, "fr", { data: events, texts: {} }), activities: acts.activities }, reading(claimed));
    assert.ok(!d.pack.actions.fight!.contributes.some((x) => x.objective === "wv-1"));
  });
  test("clause entière : une activité désignée remplit l'objectif (world boss, D99)", () => {
    const whole: Vault = { ...matched, objectives: { ...matched.objectives, "wv-1": { ...matched.objectives["wv-1"]!, match: [{ kinds: ["WORLD_BOSS"], activities: ["fight"], whole: true }] } } };
    const c = withVault(contentOf([guide], catalogue, {}, "fr", { data: whole, texts: {} }), reading());
    assert.deepEqual(c.pack.actions.fight!.contributes.at(-1), { objective: "wv-1", amount: 3 });
  });
});

test("routine pas finie : quotidiens et hebdomadaires encore à faire (D88)", () => {
  assert.equal(routineLeft(base, reading()), 1); // wv-1 à 1/3 ; wv-2 à réclamer ; spécial ignoré
  assert.equal(routineLeft(base, undefined), 0);
});

test("horloge : moins de 15 % de la période avant la remise", () => {
  const c = withVault(base, reading());
  const midnight = Date.parse("2026-12-12T00:00Z");
  assert.equal(closingOf(c, "wv-1", Date.parse("2026-12-11T20:00Z")), undefined); // 4 h sur 24 h
  assert.equal(closingOf(c, "wv-1", Date.parse("2026-12-11T21:00Z")), midnight); // 3 h
  assert.equal(closingOf(c, "wv-2", Date.parse("2026-12-11T21:00Z")), undefined); // hebdomadaire : lundi 07:30
  assert.equal(closingOf(c, "wv-2", Date.parse("2026-12-14T07:00Z")), Date.parse("2026-12-14T07:30Z"));
  assert.deepEqual([leftText(45 * 60_000), leftText(125 * 60_000)], ["45 min", "2 h 05"]);
});
