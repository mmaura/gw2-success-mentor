/** Contenu publié par le Data Builder : guides et catalogue, réunis pour le moteur et l'affichage. */
import { asPack, merge, type Cycle, type Pack } from "../../../engine/src/index.ts";

interface Place {
  map: number;
  kind: string;
  waypoints?: number[];
  coord?: [number, number];
}

export interface Reward {
  type: string;
  id?: number;
  count?: number;
}

interface Extra {
  objectives: Record<string, {
    api: number; dormant?: boolean; category?: number; rank?: number; wiki?: Record<string, string>; values?: Record<string, number[]>; icon?: string; rewards?: Reward[];
    /** D81 : période, remise ; D83 : festival. */ period?: string; reset?: { period: string; at: string }; festival?: string;
    /** D82 : or estimé d'après le contenu moyen des coffres `items`, compris dans `values.coins`. */ estimated?: { coins: number; items: number[] };
  }>;
  actions: Record<string, { quest?: number }>;
  /** `access` : contenus du compte dont un seul suffit à ouvrir l'accès (D85). */
  unlocks: Record<string, { mastery?: [number, number]; access?: string[] }>;
  locations: Record<string, Place>;
  waypoints: Record<string, { code: string; coord: [number, number] }>;
  categories: Record<string, { group: string; order: number; icon: string }>;
  groups: Record<string, { order: number }>;
  items: Record<string, { icon: string }>;
  icons: Record<string, string>;
}

/** Activité publiée (D92, lot E) : méta-événement, world boss ou convergence avec son horaire (D32), ou fractale sans horaire (D96). */
export interface Activity {
  kind: string;
  map: number;
  traits: string[];
  cycle?: Cycle;
  /** Nombre maximal d'événements d'une activité à horaire, d'après son méta-événement sur le wiki (D101) ; absent : 1. */
  events?: number;
  /** Fractale : ses échelles (D96). */
  scales?: number[];
  /** Actions du catalogue faites pendant l'activité : elles prennent son lieu (D96). */
  actions?: string[];
  /** Récompenses garanties (D97) : nom du wiki, objet de l'API s'il est connu, quantité ou fourchette, limite par compte. */
  rewards?: { name: string; item?: number; qty: string; limit?: "DAY" | "WEEK" }[];
  names: string[];
  wiki: string;
  waypoint?: { id: number; code: string; coord?: [number, number] };
}
export interface Activities {
  activities: Record<string, Activity>;
}

/**
 * Pur : activités → pack du moteur. Chacune devient un lieu, un événement à horaire `PROBABLE` (D32) et une action sans
 * contribution propre : elle n'est utile que si un objectif lui est relié (chambre forte, D93) ou en mode *Farm*. Sans horaire
 * (fractale, D96), ni événement ni place en *Farm*. `catalogue` : actions incluses, reprises avec le lieu de l'activité.
 */
export function activityPack(data: Activities, texts: Texts, language: string, catalogue: Record<string, unknown> = {}): RawPack {
  const out = { format: 1, validations: {}, unlocks: {}, objectives: {}, locations: {}, events: {}, actions: {}, waypoints: {}, texts: { [language]: {} } } as unknown as RawPack & Extra;
  // Noms des cartes et points de passage, tels que compilés ; titres des activités repris pour l'événement et l'action.
  const words: Texts = { ...texts };
  const titleOf = (id: string, a: Activity): string => texts[`activities.${id}.title`] ?? a.wiki;
  // Un même titre sur plusieurs cartes (incursions, anomalies) : le nom de la carte les distingue (D95).
  const seen = Object.entries(data.activities).map(([id, a]) => titleOf(id, a));
  const shared = new Set(seen.filter((t, i) => seen.indexOf(t) !== i));
  for (const [id, a] of Object.entries(data.activities)) {
    const place = `place:${id}`;
    // Sans position, le point de passage n'est pas repris : l'application propose alors ceux de la carte.
    const point = a.waypoint?.coord ? { ...a.waypoint, coord: a.waypoint.coord } : undefined;
    out.locations[place] = { map: a.map, kind: "POINT", ...(point ? { waypoints: [point.id], coord: point.coord } : {}) };
    if (point) out.waypoints[String(point.id)] = { code: point.code, coord: point.coord };
    if (a.cycle) out.events[id] = { availability: "RECURRING", confidence: "PROBABLE", cycle: a.cycle, location: place };
    out.actions[id] = { type: a.kind, scope: "ACCOUNT", repeat: { limit: "UNLIMITED" }, conditions: { all: [] }, contributes: [], ...(a.cycle ? { event: id } : { location: place }) } as never;
    for (const included of a.actions ?? []) {
      const action = catalogue[included];
      if (action) out.actions[included] = { ...(action as object), location: place } as never;
    }
    const map = texts[`maps.${a.map}.title`];
    const title = shared.has(titleOf(id, a)) && map ? `${titleOf(id, a)} (${map})` : titleOf(id, a);
    words[`activities.${id}.title`] = title;
    words[`events.${id}.title`] = title;
    words[`actions.${id}.title`] = title;
  }
  out.texts[language] = words;
  return out;
}

/** Clause d'`ObjectiveMatch` (D92) : `traits` tous exigés, `kinds` l'une, `maps`, cible nommée, ennemis ; vide : partout. */
export interface VaultClause {
  traits?: string[];
  kinds?: string[];
  maps?: number[];
  target?: string;
  enemies?: string[];
  /** Activités désignées par la sorte et la cible (lot E). */
  activities?: string[];
  /** Une seule activité désignée remplit l'objectif (world boss, D99). */
  whole?: boolean;
}

/** Chambre forte du sorcier (`dist/vault/data.json`) : saison, objectifs et récompenses publics. */
export interface Vault {
  season: { start: string; end: string };
  currency: { id: number; icon: string };
  /** Remises quotidienne et hebdomadaire (D81), au format de `periodAt()`. */
  resets: { daily: { period: "DAY"; at: string }; weekly: { period: "WEEK"; at: string } };
  /** `wv-<id>` ; `track` : PvE, PvP, WvW, Bonus ; `match` : activités qui le font avancer, l'une suffit (D92, lot C). */
  objectives: Record<string, { api: number; track: string; acclaim: number; match?: VaultClause[] }>;
  /** Traits qu'apporte une action d'un guide selon son type (lot D). */
  types?: Record<string, string[]>;
  listings: Record<string, { item: number; count: number; type: string; cost: number }>;
  items: Record<string, { icon: string }>;
}

export type Texts = Record<string, string>;
export type RawCatalogue = Pack & Extra & { pricedAt?: string; modes?: Modes };
/** Catégories de chaque mode (D88), publiées par le catalogue. */
export interface Modes {
  fractals?: number[];
}
export type RawPack = RawCatalogue & { texts: Record<string, Texts> };

export interface Content extends Extra {
  pack: Pack;
  texts: Texts;
  /** Objectifs proposés d'office. */
  active: string[];
  /** Jour du relevé des prix, AAAA-MM-JJ. */
  pricedAt?: string;
  /** Catégories dont lire le programme (D81) : celles des quotidiens et hebdomadaires. */
  offered: number[];
  /** Remises distinctes des objectifs périodiques et de la chambre forte, au format de `periodAt()`. */
  resets: { period: string; at: string }[];
  /** Absente si le site ne la publie pas. */
  vault?: Vault;
  modes?: Modes;
  /** Activités publiées (lot E) ; leurs actions et événements portent le même identifiant. */
  activities?: Record<string, Activity>;
  /** Dernier changement des données publiées, heure UTC ISO. */
  updated?: string;
}

/** Les guides l'emportent sur le catalogue. */
export function contentOf(
  guides: RawPack[], catalogue: RawCatalogue, catalogueTexts: Texts, language: string, vault?: { data: Vault; texts: Texts }, activities?: { data: Activities; texts: Texts },
): Content {
  if (activities) guides = [...guides, activityPack(activities.data, activities.texts, language, catalogue.actions)];
  const all = [catalogue, ...guides];
  const pick = <K extends keyof Extra>(key: K): Extra[K] => Object.assign({}, ...all.map((x) => x[key])) as Extra[K];
  const objectives: Extra["objectives"] = {};
  for (const x of all) for (const [id, o] of Object.entries(x.objectives)) objectives[id] = { ...objectives[id], ...o };
  return {
    pack: merge([...guides, catalogue].map(asPack)),
    objectives, actions: pick("actions"), unlocks: pick("unlocks"), locations: pick("locations"), waypoints: pick("waypoints"),
    categories: pick("categories"), groups: pick("groups"), items: pick("items"), icons: pick("icons"),
    texts: Object.assign({}, vault?.texts, catalogueTexts, ...guides.map((g) => g.texts[language])) as Texts,
    active: Object.keys(objectives).filter((id) => !objectives[id]!.dormant),
    offered: [...new Set(Object.values(objectives).flatMap((o) => (o.reset && o.category !== undefined ? [o.category] : [])))].sort((a, b) => a - b),
    resets: resetsOf([...Object.values(objectives).flatMap((o) => (o.reset ? [o.reset] : [])), ...(vault ? Object.values(vault.data.resets) : [])]),
    ...(catalogue.pricedAt === undefined ? {} : { pricedAt: catalogue.pricedAt }),
    ...(catalogue.modes === undefined ? {} : { modes: catalogue.modes }),
    ...(vault === undefined ? {} : { vault: vault.data }),
    ...(activities === undefined ? {} : { activities: activities.data.activities }),
  };
}

function resetsOf(all: { period: string; at: string }[]): { period: string; at: string }[] {
  const seen = new Map(all.map((r) => [`${r.period} ${r.at}`, { period: r.period, at: r.at }]));
  return [...seen.keys()].sort().map((k) => seen.get(k)!);
}

interface Entry {
  file: string;
  sha256: string;
}

export class ContentError extends Error {}

export async function loadContent(base: URL, language: string): Promise<Content> {
  const response = await fetch(new URL("manifest.json", base), { cache: "no-cache" });
  if (!response.ok) throw new ContentError(`manifeste : ${response.status}`);
  const manifest = (await response.json()) as { packs: Entry[]; catalogue: Entry[]; vault?: Entry[]; activities?: Entry[]; updated?: string };
  const file = (entries: Entry[], name: string): Promise<unknown> => {
    const entry = entries.find((x) => x.file === name);
    if (!entry) throw new ContentError(`fichier absent du manifeste : ${name}`);
    return verified(base, entry);
  };
  const catalogue = (name: string): Promise<unknown> => file(manifest.catalogue, `catalogue/${name}.json`);
  const vault = manifest.vault && Promise.all([file(manifest.vault, "vault/data.json"), file(manifest.vault, `vault/${language}.json`)]);
  const acts = manifest.activities && Promise.all([file(manifest.activities, "activities/data.json"), file(manifest.activities, `activities/${language}.json`)]);
  const [data, texts, chest, act, ...guides] = await Promise.all([catalogue("data"), catalogue(language), vault, acts, ...manifest.packs.map((x) => verified(base, x))]);
  const found = chest === undefined ? undefined : { data: chest[0] as Vault, texts: chest[1] as Texts };
  const done = act === undefined ? undefined : { data: act[0] as Activities, texts: act[1] as Texts };
  const content = contentOf(guides as RawPack[], data as RawCatalogue, texts as Texts, language, found, done);
  return typeof manifest.updated === "string" ? { ...content, updated: manifest.updated } : content;
}

/** L'empreinte du manifeste est contrôlée avant tout usage (docs/CLIENT.md §7). */
async function verified(base: URL, entry: Entry): Promise<unknown> {
  const url = new URL(entry.file, base);
  url.searchParams.set("v", entry.sha256.slice(0, 16));
  const response = await fetch(url);
  if (!response.ok) throw new ContentError(`${entry.file} : ${response.status}`);
  const body = await response.arrayBuffer();
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", body));
  const hex = [...digest].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (hex !== entry.sha256) throw new ContentError(`${entry.file} : empreinte différente du manifeste`);
  return JSON.parse(new TextDecoder().decode(body));
}
