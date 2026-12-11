/** Contenu publié par le Data Builder : guides et catalogue, réunis pour le moteur et l'affichage. */
import { asPack, merge, type Pack } from "../../../engine/src/index.ts";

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
  unlocks: Record<string, { mastery?: [number, number] }>;
  locations: Record<string, Place>;
  waypoints: Record<string, { code: string; coord: [number, number] }>;
  categories: Record<string, { group: string; order: number; icon: string }>;
  groups: Record<string, { order: number }>;
  items: Record<string, { icon: string }>;
  icons: Record<string, string>;
}

export type Texts = Record<string, string>;
export type RawCatalogue = Pack & Extra & { pricedAt?: string };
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
}

/** Les guides l'emportent sur le catalogue. */
export function contentOf(guides: RawPack[], catalogue: RawCatalogue, catalogueTexts: Texts, language: string): Content {
  const all = [catalogue, ...guides];
  const pick = <K extends keyof Extra>(key: K): Extra[K] => Object.assign({}, ...all.map((x) => x[key])) as Extra[K];
  const objectives: Extra["objectives"] = {};
  for (const x of all) for (const [id, o] of Object.entries(x.objectives)) objectives[id] = { ...objectives[id], ...o };
  return {
    pack: merge([...guides, catalogue].map(asPack)),
    objectives, actions: pick("actions"), unlocks: pick("unlocks"), locations: pick("locations"), waypoints: pick("waypoints"),
    categories: pick("categories"), groups: pick("groups"), items: pick("items"), icons: pick("icons"),
    texts: Object.assign({}, catalogueTexts, ...guides.map((g) => g.texts[language])) as Texts,
    active: Object.keys(objectives).filter((id) => !objectives[id]!.dormant),
    offered: [...new Set(Object.values(objectives).flatMap((o) => (o.reset && o.category !== undefined ? [o.category] : [])))].sort((a, b) => a - b),
    ...(catalogue.pricedAt === undefined ? {} : { pricedAt: catalogue.pricedAt }),
  };
}

interface Entry {
  file: string;
  sha256: string;
}

export class ContentError extends Error {}

export async function loadContent(base: URL, language: string): Promise<Content> {
  const response = await fetch(new URL("manifest.json", base), { cache: "no-cache" });
  if (!response.ok) throw new ContentError(`manifeste : ${response.status}`);
  const manifest = (await response.json()) as { packs: Entry[]; catalogue: Entry[] };
  const catalogue = (name: string): Promise<unknown> => {
    const entry = manifest.catalogue.find((x) => x.file === `catalogue/${name}.json`);
    if (!entry) throw new ContentError(`fichier absent du manifeste : ${name}`);
    return verified(base, entry);
  };
  const [data, texts, ...guides] = await Promise.all([catalogue("data"), catalogue(language), ...manifest.packs.map((x) => verified(base, x))]);
  return contentOf(guides as RawPack[], data as RawCatalogue, texts as Texts, language);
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
