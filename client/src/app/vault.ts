/**
 * Chambre forte du sorcier. Le programme du compte dit quels objectifs sont quotidiens ou hebdomadaires : seuls ceux-là
 * entrent dans le moteur, comme des périodiques (D81) qui rapportent la valeur `acclaim`. Les spéciaux sont seulement affichés.
 */
import { periodAt, type Facts, type Pack } from "../../../engine/src/index.ts";
import { vaultAt, type Reading, type VaultMeta, type VaultRow } from "../api/gw2.ts";
import type { Content, VaultClause } from "./content.ts";

export const VALUE = "acclaim";
export const VALIDATION = "wv-api";
const PERIODS = ["daily", "weekly"] as const;
export const TRACKS = ["daily", "weekly", "special"] as const;
export type Track = (typeof TRACKS)[number];

const idOf = (api: number): string => `wv-${api}`;

/** Contenu augmenté des objectifs attribués au compte. Sans chambre forte publiée ni lue : le même contenu. */
export function withVault(content: Content, reading: Reading | undefined): Content {
  const vault = content.vault;
  const read = reading?.vault;
  if (!vault) return content;
  const icons = { ...content.icons, [VALUE]: vault.currency.icon };
  if (!read) return { ...content, icons };
  const objectives: Pack["objectives"] = { ...content.pack.objectives };
  const actions: Pack["actions"] = { ...content.pack.actions };
  for (const period of PERIODS) {
    for (const row of read[period].objectives) {
      const id = idOf(row.id);
      const known = vault.objectives[id];
      if (!known || row.complete <= 0) continue;
      objectives[id] = { tiers: [row.complete], validation: VALIDATION, values: { [VALUE]: [known.acclaim] }, reset: vault.resets[period] };
      actions[id] = {
        type: "OTHER", scope: "ACCOUNT", repeat: { limit: "UNLIMITED" }, conditions: { all: [] }, contributes: [{ objective: id, amount: 1 }], guide: false,
      };
      // Récompense réclamée : plus rien à gagner, aucune action ne le sert en passant (D101).
      if (row.claimed) continue;
      // Les actions des guides qui remplissent l'objectif en passant (D87, lot D) ; une activité d'une clause entière le remplit (D99) ;
      // pour un objectif d'événements, une activité compte au plus pour tous ceux de son méta-événement (D101).
      const whole = wholeOf(known.match ?? []);
      const events = (known.match ?? []).some((c) => c.traits?.includes("EVENTS"));
      for (const action of fillers(content, known.match ?? [])) {
        const a = actions[action]!;
        const amount = whole.has(action) ? row.complete : events ? Math.min(row.complete, content.activities?.[action]?.events ?? 1) : 1;
        actions[action] = { ...a, contributes: [...a.contributes, { objective: id, amount }] };
      }
    }
  }
  const pack: Pack = { ...content.pack, validations: { ...content.pack.validations, [VALIDATION]: { absent: "NOT_STARTED" } }, objectives, actions };
  return { ...content, pack, icons };
}

/** Avancement et programme des objectifs entrés dans le moteur. */
/** `now` : une chambre forte lue avant la remise d'une période ne compte plus pour celle-ci (D89) ; absent, l'heure de sa lecture. */
/**
 * Actions du pack qui satisfont l'une des clauses : activités désignées (lot E), ou traits et carte. Traits d'une action :
 * ceux de son activité, sinon ceux de son type (`Vault.types`). « Partout » et familles d'ennemis restent sans action.
 */
export function fillers(content: Content, clauses: readonly VaultClause[]): string[] {
  const types = content.vault?.types ?? {};
  const { pack } = content;
  const named = new Set(clauses.flatMap((c) => c.activities ?? []));
  const usable = clauses.filter((c) => (c.traits?.length ?? 0) > 0 && !c.kinds && c.target === undefined && !c.enemies);
  if (usable.length === 0 && named.size === 0) return [];
  // Objectif « tel world boss ou événements » : un autre world boss ne compte pas (propriétaire, D100).
  const boss = clauses.some((c) => c.kinds?.includes("WORLD_BOSS"));
  return Object.entries(pack.actions)
    .filter(([id, a]) => {
      if (named.has(id)) return true;
      if (boss && content.activities?.[id]?.kind === "WORLD_BOSS") return false;
      const traits = content.activities?.[id]?.traits ?? types[a.type] ?? [];
      if (traits.length === 0) return false;
      const location = a.location ?? (a.event === undefined ? undefined : pack.events[a.event]?.location);
      const map = location === undefined ? undefined : pack.locations[location]?.map;
      return usable.some((c) => c.traits!.every((t) => traits.includes(t)) && (!c.maps || (map !== undefined && c.maps.includes(map))));
    })
    .map(([id]) => id);
}

/** Activités désignées par une clause entière (`whole`) : une seule remplit l'objectif (D99). */
export function wholeOf(clauses: readonly VaultClause[]): Set<string> {
  return new Set(clauses.flatMap((c) => (c.whole ? (c.activities ?? []) : [])));
}

export function vaultFacts(content: Content, reading: Reading, now = vaultAt(reading)): { progress: NonNullable<Facts["reading"]>["progress"]; listed: Record<string, boolean> } {
  const progress: NonNullable<Facts["reading"]>["progress"] = {};
  const listed: Record<string, boolean> = {};
  const resets = content.vault?.resets;
  for (const period of PERIODS) {
    if (resets && vaultAt(reading) < periodAt(resets[period].period, resets[period].at, now).from) continue;
    for (const row of reading.vault?.[period].objectives ?? []) {
      const id = idOf(row.id);
      if (!content.pack.objectives[id]) continue;
      progress[id] = { current: Math.min(row.current, row.complete), done: row.current >= row.complete };
      listed[id] = true;
    }
  }
  return { progress, listed };
}

export interface VaultLine {
  id: string;
  /** Piste : PvE, PvP, WvW, Bonus ; vide si l'objectif n'est pas publié. */
  track: string;
  acclaim: number;
  current: number;
  complete: number;
  state: "TODO" | "CLAIM" | "CLAIMED";
}

export interface ShopLine {
  id: string;
  item: number;
  count: number;
  type: string;
  cost: number;
  purchased: number;
  limit?: number;
  /** Vrai : solde suffisant et limite non atteinte ; absent : solde inconnu. */
  affordable?: boolean;
}

export interface VaultView {
  /** Lu à cette heure ; la période a pu changer depuis. */
  at: number;
  tracks: Record<Track, { lines: VaultLine[]; meta?: VaultMeta }>;
  acclaim?: number;
  shop: ShopLine[];
  seasonEnd: number;
}

/** Objectifs quotidiens et hebdomadaires de la chambre forte encore à faire, pour signaler une routine non faite (D88). */
export function routineLeft(content: Content, reading: Reading | undefined): number {
  const view = vaultView(content, reading);
  return view ? PERIODS.reduce((n, p) => n + view.tracks[p].lines.filter((l) => l.state === "TODO").length, 0) : 0;
}

const stateOf = (row: VaultRow): VaultLine["state"] => (row.claimed ? "CLAIMED" : row.current >= row.complete ? "CLAIM" : "TODO");

/** Ce qu'affiche l'onglet ; absent tant que rien n'est publié ou lu. Récompenses : vedettes, puis ordinaires, puis anciennes ; par prix. */
export function vaultView(content: Content, reading: Reading | undefined): VaultView | undefined {
  const vault = content.vault;
  const read = reading?.vault;
  if (!vault || !reading || !read) return undefined;
  const line = (row: VaultRow): VaultLine => {
    const known = vault.objectives[idOf(row.id)];
    return { id: idOf(row.id), track: known?.track ?? "", acclaim: known?.acclaim ?? 0, current: Math.min(row.current, row.complete), complete: row.complete, state: stateOf(row) };
  };
  const tracks = Object.fromEntries(TRACKS.map((t) => [t, { lines: read[t].objectives.map(line), ...(read[t].meta ? { meta: read[t].meta } : {}) }])) as VaultView["tracks"];
  const bought = new Map(read.listings.map((x) => [String(x.id), x]));
  const order = ["Featured", "Normal", "Legacy"];
  const rank = (type: string): number => (order.includes(type) ? order.indexOf(type) : order.length);
  const shop = Object.entries(vault.listings)
    .map(([id, x]): ShopLine => {
      const own = bought.get(id);
      const purchased = own?.purchased ?? 0;
      const open = own?.limit === undefined || purchased < own.limit;
      return {
        id, item: x.item, count: x.count, type: x.type, cost: x.cost, purchased, ...(own?.limit === undefined ? {} : { limit: own.limit }),
        ...(read.acclaim === undefined ? {} : { affordable: open && read.acclaim >= x.cost }),
      };
    })
    .sort((a, b) => rank(a.type) - rank(b.type) || a.cost - b.cost || Number(a.id) - Number(b.id));
  return { at: vaultAt(reading), tracks, shop, seasonEnd: Date.parse(vault.season.end), ...(read.acclaim === undefined ? {} : { acclaim: read.acclaim }) };
}
