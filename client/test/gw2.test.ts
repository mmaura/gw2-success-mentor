import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { ApiError, excess, issue, looksLikeKey, read, type Fetch, type Reading } from "../src/api/gw2.ts";

const KEY = "00000000-0000-0000-0000-000000000000000000000000-0000-0000-000000000000".replace(/0/g, "A");
const NOW = Date.parse("2026-12-11T18:00Z");
const DAY = 86_400_000;

type Reply = unknown | { status: number };
const OK: Record<string, Reply> = {
  "/v2/createsubtoken": { subtoken: "sub" },
  "/v2/tokeninfo": { permissions: ["account", "progression", "characters"] },
  "/v2/account": { id: "acc", access: ["GuildWars2", "PathOfFire"] },
  "/v2/account/achievements": [{ id: 1, current: 2, done: false, bits: [0] }, { id: 2, done: true }],
  "/v2/account/masteries": [{ id: 13, level: 1 }],
  "/v2/characters": ["Ça Va", "B"],
  "/v2/characters/%C3%87a%20Va/quests": [363],
};

function api(over: Record<string, Reply | ((token: string) => Reply)> = {}): { fetch: Fetch; calls: { path: string; token: string | null; init: RequestInit }[] } {
  const calls: { path: string; token: string | null; init: RequestInit }[] = [];
  return {
    calls,
    fetch: async (raw, init) => {
      const url = new URL(raw);
      const token = url.searchParams.get("access_token");
      calls.push({ path: url.pathname, token, init });
      assert.equal(url.origin, "https://api.guildwars2.com");
      let body = { ...OK, ...over }[url.pathname];
      if (typeof body === "function") body = body(token ?? "");
      if (body instanceof Error) throw body;
      const status = (body as { status?: number } | undefined)?.status ?? (body === undefined ? 404 : 200);
      return new Response(status === 200 ? JSON.stringify(body) : "{}", { status });
    },
  };
}
const fails = (failure: string) => (e: unknown) => e instanceof ApiError && e.failure === failure;
const token = { value: "old", expires: NOW + 20 * DAY };

describe("clé et subtoken (D71)", () => {
  test("forme de la clé", () => {
    assert.equal(looksLikeKey("AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAAAAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA"), true);
    assert.equal(looksLikeKey("mot de passe"), false);
  });
  test("la clé principale ne sert qu'à émettre le subtoken", async () => {
    const a = api();
    await read(a.fetch, KEY, undefined, "Ça Va", undefined, NOW);
    assert.deepEqual(a.calls.filter((c) => c.token === KEY).map((c) => c.path), ["/v2/createsubtoken"]);
  });
  test("ni cache, ni référent, ni cookie", async () => {
    const a = api();
    await read(a.fetch, KEY, undefined, undefined, undefined, NOW);
    for (const { init } of a.calls) assert.deepEqual([init.cache, init.referrerPolicy, init.credentials], ["no-store", "no-referrer", "omit"]);
  });
  test("un subtoken valable est réutilisé, puis renouvelé avant expiration", async () => {
    const a = api();
    await read(a.fetch, KEY, token, undefined, undefined, NOW);
    assert.equal(a.calls.some((c) => c.path === "/v2/createsubtoken"), false);
    const r = await read(api().fetch, KEY, { value: "old", expires: NOW + DAY }, undefined, undefined, NOW);
    assert.deepEqual(r.token, { value: "sub", expires: NOW + 30 * DAY });
  });
  test("subtoken refusé avant l'heure : renouvelé une fois", async () => {
    const r = await read(api({ "/v2/account": (t: string) => (t === "old" ? { status: 401 } : { id: "acc" }) }).fetch, KEY, token, undefined, undefined, NOW);
    assert.equal(r.token.value, "sub");
    await assert.rejects(read(api({ "/v2/account": { status: 401 } }).fetch, KEY, token, undefined, undefined, NOW), fails("REFUSED"));
  });
  test("clé refusée", () => assert.rejects(issue(api({ "/v2/createsubtoken": { status: 401 } }).fetch, KEY, NOW), fails("REFUSED")));
  test("clé inexistante : 400 « invalid key »", async () => {
    const reply = (text: string): Fetch => async () => new Response(JSON.stringify({ text }), { status: 400 });
    await assert.rejects(issue(reply("invalid key"), KEY, NOW), fails("REFUSED"));
    await assert.rejects(issue(reply("autre"), KEY, NOW), fails("UNAVAILABLE"));
  });
  test("droits en trop signalés, droits manquants refusés", async () => {
    // `wallet` est demandé (solde de la chambre forte), sans être exigé.
    assert.deepEqual(await excess(api({ "/v2/tokeninfo": { permissions: ["account", "progression", "characters", "wallet", "inventories"] } }).fetch, token), ["inventories"]);
    await assert.rejects(excess(api({ "/v2/tokeninfo": { permissions: ["account"] } }).fetch, token), (e) => e instanceof ApiError && e.permissions.join() === "progression,characters");
  });
  test("une erreur ne contient ni clé ni subtoken", async () => {
    for (const over of [{ "/v2/account": { status: 503 } }, { "/v2/account": new TypeError(KEY) }, { "/v2/account": { id: 3 } }]) {
      const error = await read(api(over).fetch, KEY, token, undefined, undefined, NOW).then(() => assert.fail(), (e: Error) => e);
      assert.doesNotMatch(`${error.stack} ${JSON.stringify(error)} ${String(error.cause)}`, /AAAA|\bold\b/);
    }
  });
});

describe("lecture du compte", () => {
  const previous: Reading = { at: 0, account: "acc", achievements: [], masteries: [], characters: [], quests: { B: [1], Parti: [2] } };
  test("complète", async () => {
    const { reading } = await read(api().fetch, KEY, token, "Ça Va", previous, NOW);
    assert.deepEqual(reading, {
      at: NOW, account: "acc", access: ["GuildWars2", "PathOfFire"], masteries: [{ id: 13, level: 1 }], characters: ["Ça Va", "B"], quests: { "Ça Va": [363], B: [1] },
      achievements: [{ id: 1, current: 2, done: false, bits: [0] }, { id: 2, done: true }],
    });
  });
  test("un autre compte ne reprend pas les étapes du précédent", async () => {
    assert.deepEqual((await read(api().fetch, KEY, token, undefined, { ...previous, account: "x" }, NOW)).reading.quests, {});
  });
  for (const [label, reply, failure] of [["panne", { status: 503 }, "UNAVAILABLE"], ["trop de demandes", { status: 429 }, "UNAVAILABLE"], ["partielle", { status: 206 }, "UNAVAILABLE"],
    ["droit manquant", { status: 403 }, "PERMISSIONS"], ["inattendue", { a: 1 }, "INVALID"]] as const) {
    test(`${label} : rejetée en bloc`, () => assert.rejects(read(api({ "/v2/account/masteries": reply }).fetch, KEY, token, undefined, previous, NOW), fails(failure)));
  }
});
