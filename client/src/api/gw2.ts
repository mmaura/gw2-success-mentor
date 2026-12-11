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
  achievements: Row[];
  masteries: { id: number; level: number }[];
  characters: string[];
  /** Étapes d'histoire par personnage ; seul le personnage choisi est relu. */
  quests: Record<string, number[]>;
  /** Succès au programme, par catégorie (D81) ; lu sans clé, absent si l'API n'a pas répondu. */
  offers?: Record<string, number[]>;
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
  const data = await call(fetch, "/v2/createsubtoken", key, { permissions: PERMISSIONS.join(), expire: new Date(expires).toISOString() });
  return { value: text(field(data, "subtoken")), expires };
}

/** Droits de la clé principale, lus par le subtoken : en trop, ou manquants (erreur). */
export async function excess(fetch: Fetch, token: Token): Promise<string[]> {
  const granted = list(field(await call(fetch, "/v2/tokeninfo", token.value), "permissions")).map(text);
  const missing = PERMISSIONS.filter((p) => !granted.includes(p));
  if (missing.length > 0) throw new ApiError("PERMISSIONS", missing);
  return granted.filter((p) => !PERMISSIONS.includes(p));
}

/** Lecture complète, ou erreur : jamais un mélange (docs/CLIENT.md §6). `categories` : programme à lire (D81). */
export async function read(
  fetch: Fetch, key: string, known: Token | undefined, character: string | undefined, previous: Reading | undefined, now: number, categories: readonly number[] = [],
): Promise<Account> {
  const fresh = expiring(known, now);
  let token = fresh ? await issue(fetch, key, now) : known!;
  const offers = offersOf(fetch, categories);
  const withOffers = async (reading: Reading): Promise<Reading> => {
    const found = await offers;
    return found === undefined ? reading : { ...reading, offers: found };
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
  return {
    at, account: id, characters, quests,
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
