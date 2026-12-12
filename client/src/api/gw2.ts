/** Lecture du compte (docs/CLIENT.md §6 et §7). Clé et subtoken ne figurent ni dans les erreurs, ni dans un journal. */

export type Failure =
  /** Clé ou subtoken refusé par l'API. */
  | "REFUSED"
  /** Droits insuffisants. */
  | "PERMISSIONS"
  /** Panne, réseau coupé, trop de demandes. */
  | "UNAVAILABLE"
  /** Réponse inattendue. */
  | "INVALID";

export class ApiError extends Error {
  readonly failure: Failure;
  readonly permissions: string[];
  constructor(failure: Failure, permissions: string[] = []) {
    super(failure);
    this.failure = failure;
    this.permissions = permissions;
  }
}

export const PERMISSIONS = ["account", "progression", "characters"];
/** Demandés en plus, sans être exigés : `wallet` donne le solde d'Acclamations astrales. Une clé qui ne l'a pas plafonne le subtoken sans erreur. */
export const OPTIONAL = ["wallet"];
const HOST = "https://api.guildwars2.com";
const DAY = 86_400_000;
const LIFE = 30 * DAY;
const RENEW = 3 * DAY;

export type Fetch = (url: string, init: RequestInit) => Promise<Response>;

export interface Token {
  value: string;
  expires: number;
}

export interface Row {
  id: number;
  current?: number;
  done?: boolean;
  bits?: number[];
}

/** Dernière lecture complète. Reste dans le navigateur. */
export interface Reading {
  at: number;
  account: string;
  /** Contenus possédés (`access` de `/v2/account` : GuildWars2, HeartOfThorns…) ; absent d'une lecture ancienne. */
  access?: string[];
  achievements: Row[];
  masteries: { id: number; level: number }[];
  characters: string[];
  /** Étapes d'histoire par personnage ; seul le personnage choisi est relu. */
  quests: Record<string, number[]>;
  /** Succès au programme, par catégorie (D81) ; lu sans clé, absent si l'API n'a jamais répondu. */
  offers?: Record<string, number[]>;
  /** Heure de lecture du programme ; absente : `at` (lecture ancienne). */
  offersAt?: number;
  /** Chambre forte du sorcier ; absente si l'API n'a jamais répondu. */
  vault?: VaultReading;
  /** Heure de lecture de la chambre forte ; absente : `at`. */
  vaultAt?: number;
}

export const offersAt = (r: Reading): number => r.offersAt ?? r.at;
export const vaultAt = (r: Reading): number => r.vaultAt ?? r.at;

/** Objectif de la chambre forte attribué au compte. */
export interface VaultRow {
  id: number;
  current: number;
  complete: number;
  claimed: boolean;
}

/** Récompense de la série quotidienne ou hebdomadaire. */
export interface VaultMeta {
  current: number;
  complete: number;
  item?: number;
  acclaim?: number;
  claimed: boolean;
}

export interface VaultTrack {
  objectives: VaultRow[];
  meta?: VaultMeta;
}

export interface VaultReading {
  daily: VaultTrack;
  weekly: VaultTrack;
  special: VaultTrack;
  /** Achats de la saison, par récompense ; `limit` absent : sans limite. */
  listings: { id: number; purchased: number; limit?: number }[];
  /** Solde d'Acclamations astrales ; absent sans le droit `wallet`. */
  acclaim?: number;
}

export interface Account {
  token: Token;
  reading: Reading;
}

/** Forme d'une clé GW2 ; évite d'envoyer n'importe quel texte collé. */
export const looksLikeKey = (text: string): boolean => /^[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{20}(-[0-9A-F]{4}){3}-[0-9A-F]{12}$/i.test(text);

export const expiring = (token: Token | undefined, now: number): boolean => !token || token.expires - now < RENEW;

/** `token` absent : donnée publique, lue sans jeton. */
async function call(fetch: Fetch, path: string, token: string | undefined, query: Record<string, string> = {}): Promise<unknown> {
  const url = `${HOST}${path}?${new URLSearchParams({ v: "latest", ...query, ...(token === undefined ? {} : { access_token: token }) })}`;
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store", referrerPolicy: "no-referrer", credentials: "omit", signal: AbortSignal.timeout(30_000) });
  } catch {
    throw new ApiError("UNAVAILABLE");
  }
  if (response.status === 401) throw new ApiError("REFUSED");
  // L'API répond 400 « invalid key » à une clé bien formée mais inexistante.
  if (response.status === 400 && /invalid (key|access token)/i.test(await response.text().catch(() => ""))) throw new ApiError("REFUSED");
  if (response.status === 403) throw new ApiError("PERMISSIONS");
  // 206 : réponse partielle, donc incomplète.
  if (response.status !== 200) throw new ApiError("UNAVAILABLE");
  try {
    return await response.json();
  } catch {
    throw new ApiError("INVALID");
  }
}

/** Seul appel où figure la clé principale (D71). */
export async function issue(fetch: Fetch, key: string, now: number): Promise<Token> {
  const expires = now + LIFE;
  const data = await call(fetch, "/v2/createsubtoken", key, { permissions: [...PERMISSIONS, ...OPTIONAL].join(), expire: new Date(expires).toISOString() });
  return { value: text(field(data, "subtoken")), expires };
}

/** Droits de la clé principale, lus par le subtoken : en trop, ou manquants (erreur). */
export async function excess(fetch: Fetch, token: Token): Promise<string[]> {
  const granted = list(field(await call(fetch, "/v2/tokeninfo", token.value), "permissions")).map(text);
  const missing = PERMISSIONS.filter((p) => !granted.includes(p));
  if (missing.length > 0) throw new ApiError("PERMISSIONS", missing);
  return granted.filter((p) => !PERMISSIONS.includes(p) && !OPTIONAL.includes(p));
}

/**
 * Lecture par blocs datés (D89, docs/CLIENT.md §6). Le bloc compte est complet ou en erreur, jamais un mélange.
 * Chambre forte et programme en échec : ceux de `previous` (même compte) restent, avec leur heure.
 * `categories` : programme à lire (D81), relu seulement s'il date d'avant `since` (dernière remise) ;
 * `currency` : Acclamations astrales ; absent, la chambre forte n'est pas lue.
 */
export async function read(
  fetch: Fetch, key: string, known: Token | undefined, character: string | undefined, previous: Reading | undefined, now: number, categories: readonly number[] = [],
  currency?: number, since?: number,
): Promise<Account> {
  const fresh = expiring(known, now);
  let token = fresh ? await issue(fetch, key, now) : known!;
  const kept = previous?.offers;
  const current = since !== undefined && kept !== undefined && offersAt(previous!) >= since && categories.every((c) => String(c) in kept);
  const offers = current ? Promise.resolve(undefined) : offersOf(fetch, categories);
  const withOffers = async (reading: Reading): Promise<Reading> => {
    const [found, vault] = await Promise.all([offers, currency === undefined ? undefined : vaultOf(fetch, token, currency)]);
    const old = previous?.account === reading.account ? previous : undefined;
    return {
      ...reading,
      ...(found !== undefined ? { offers: found, offersAt: reading.at } : old?.offers ? { offers: old.offers, offersAt: offersAt(old) } : {}),
      ...(vault !== undefined ? { vault, vaultAt: reading.at } : old?.vault ? { vault: old.vault, vaultAt: vaultAt(old) } : {}),
    };
  };
  try {
    return { token, reading: await withOffers(await all(fetch, token, character, previous, now)) };
  } catch (error) {
    // Un subtoken refusé avant l'heure : un seul nouvel essai.
    if (fresh || !(error instanceof ApiError) || error.failure !== "REFUSED") throw error;
    token = await issue(fetch, key, now);
    return { token, reading: await withOffers(await all(fetch, token, character, previous, now)) };
  }
}

/** Programme du jour, donnée publique : sans jeton ; illisible, il reste inconnu (R15), sans faire échouer la lecture. */
async function offersOf(fetch: Fetch, categories: readonly number[]): Promise<Record<string, number[]> | undefined> {
  if (categories.length === 0) return undefined;
  try {
    const found = list(await call(fetch, "/v2/achievements/categories", undefined, { ids: [...categories].sort((a, b) => a - b).join() }));
    return Object.fromEntries(found.map((c) => [String(number(field(c, "id"))), list(field(c, "achievements")).map((a) => number(field(a, "id")))]));
  } catch (error) {
    if (error instanceof ApiError) return undefined;
    throw error;
  }
}

/** Chambre forte : illisible, elle reste inconnue sans faire échouer la lecture. Solde : seulement avec `wallet`. */
async function vaultOf(fetch: Fetch, token: Token, currency: number): Promise<VaultReading | undefined> {
  const get = (path: string): Promise<unknown> => call(fetch, path, token.value);
  try {
    const [daily, weekly, special, listings] = await Promise.all(["daily", "weekly", "special", "listings"].map((x) => get(`/v2/account/wizardsvault/${x}`)));
    const acclaim = await get("/v2/account/wallet").then(
      (wallet) => list(wallet).map((x) => ({ id: number(field(x, "id")), value: number(field(x, "value")) })).find((x) => x.id === currency)?.value ?? 0,
      (error: unknown) => {
        if (error instanceof ApiError && error.failure === "PERMISSIONS") return undefined;
        throw error;
      },
    );
    return {
      daily: trackOf(daily), weekly: trackOf(weekly), special: trackOf(special),
      listings: list(listings).map((x) => {
        const limit = optional(x, "purchase_limit");
        return { id: number(field(x, "id")), purchased: optional(x, "purchased") ?? 0, ...(limit === undefined ? {} : { limit }) };
      }),
      ...(acclaim === undefined ? {} : { acclaim }),
    };
  } catch (error) {
    if (error instanceof ApiError && error.failure !== "REFUSED") return undefined;
    throw error;
  }
}

function trackOf(x: unknown): VaultTrack {
  const objectives = list(field(x, "objectives")).map((o): VaultRow => ({
    id: number(field(o, "id")), current: number(field(o, "progress_current")), complete: number(field(o, "progress_complete")), claimed: field(o, "claimed") === true,
  }));
  const complete = optional(x, "meta_progress_complete");
  if (complete === undefined) return { objectives };
  const item = optional(x, "meta_reward_item_id");
  const acclaim = optional(x, "meta_reward_astral");
  return {
    objectives,
    meta: {
      current: optional(x, "meta_progress_current") ?? 0, complete, claimed: field(x, "meta_reward_claimed") === true,
      ...(item === undefined ? {} : { item }), ...(acclaim === undefined ? {} : { acclaim }),
    },
  };
}

async function all(fetch: Fetch, token: Token, character: string | undefined, previous: Reading | undefined, at: number): Promise<Reading> {
  const get = (path: string): Promise<unknown> => call(fetch, path, token.value);
  const [account, achievements, masteries, names] = await Promise.all(
    ["/v2/account", "/v2/account/achievements", "/v2/account/masteries", "/v2/characters"].map(get),
  );
  const id = text(field(account, "id"));
  const characters = list(names).map(text);
  const quests = previous?.account === id ? Object.fromEntries(Object.entries(previous.quests).filter(([name]) => characters.includes(name))) : {};
  if (character !== undefined && characters.includes(character)) {
    quests[character] = list(await get(`/v2/characters/${encodeURIComponent(character)}/quests`)).map(number);
  }
  const access = field(account, "access");
  return {
    at, account: id, characters, quests, ...(access === undefined ? {} : { access: list(access).map(text) }),
    achievements: list(achievements).map((x): Row => {
      const r = x as Row;
      return {
        id: number(field(x, "id")),
        ...(r.current === undefined ? {} : { current: number(r.current) }),
        ...(r.done === undefined ? {} : { done: r.done === true }),
        ...(r.bits === undefined ? {} : { bits: list(r.bits).map(number) }),
      };
    }),
    masteries: list(masteries).map((x) => ({ id: number(field(x, "id")), level: number(field(x, "level")) })),
  };
}

const invalid = (): never => {
  throw new ApiError("INVALID");
};
const field = (x: unknown, name: string): unknown => (typeof x === "object" && x !== null ? (x as Record<string, unknown>)[name] : invalid());
const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : invalid());
const text = (x: unknown): string => (typeof x === "string" ? x : invalid());
const number = (x: unknown): number => (typeof x === "number" ? x : invalid());
/** Champ numérique facultatif : absent ou nul → `undefined`. */
const optional = (x: unknown, name: string): number | undefined => {
  const value = field(x, name);
  return value === undefined || value === null ? undefined : number(value);
};
