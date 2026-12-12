/** Pack compilé (`dist/packs/<id>.json`, D41) : seulement ce que le moteur utilise. */
export type Scope = "ACCOUNT" | "CHARACTER";

/** Feuille : « unlock:<id> » ou « objective:<id> ». */
export type Condition = string | { all: Condition[] } | { any: Condition[] };

export interface Objective {
  tiers: number[];
  validation: string;
  members?: string[];
  completion?: "ALL" | "ANY" | "EQUIVALENT";
  /** Ce que rapporte chaque palier, par nom de valeur (D78). */
  values?: Record<string, number[]>;
  /** Remise d'un objectif périodique (D81) : « fait » ne vaut que jusqu'à la suivante. Format de `periodAt()`. */
  reset?: { period: "DAY" | "WEEK"; at: string };
  /** Festival dont dépend l'objectif (D83) : clé de `Pack.festivals`. */
  festival?: string;
}

export interface Validation {
  /** Sens d'un objectif absent d'une lecture réussie ; sinon il reste inconnu (R15). */
  absent?: "NOT_STARTED";
}

export interface Contribution {
  objective: string;
  amount: number;
  element?: { index: number };
}

export interface Repeat {
  limit: "UNIQUE" | "UNLIMITED" | "LIMITED";
  count?: number;
  period?: string;
  reset?: string;
  scope?: Scope;
}

export interface Action {
  type: string;
  scope: Scope;
  repeat: Repeat;
  conditions: Condition;
  contributes: Contribution[];
  unlocks?: { unlock: string }[];
  location?: string;
  event?: string;
  /** Faux : catalogue sans guide ; rien ne dit si l'action est accessible. */
  guide?: boolean;
}

export interface Segment {
  open: boolean;
  minutes: number;
}

export interface Cycle {
  lead: Segment[];
  pattern: Segment[];
}

export interface GameEvent {
  availability: "SCHEDULED" | "RECURRING" | "PLAYER_TRIGGERED" | "VARIABLE";
  confidence?: string;
  cycle?: Cycle;
  location: string;
}

export interface Pack {
  format: number;
  validations: Record<string, Validation>;
  /** `group` : accès demandés en une seule question, par exemple les étapes d'un épisode. */
  unlocks: Record<string, { scope: Scope; group?: string }>;
  locations: Record<string, { map: number }>;
  events: Record<string, GameEvent>;
  objectives: Record<string, Objective>;
  actions: Record<string, Action>;
  /** Éditions de chaque festival : jours UTC « AAAA-MM-JJ » de début et de fin, sans heure (D83). */
  festivals?: Record<string, { windows: [string, string][] }>;
}

export class PackError extends Error {}

export const FORMAT = 1;

/** Les références sont déjà contrôlées à la compilation ; seul le format est vérifié ici. */
export function asPack(data: unknown): Pack {
  const format = (data as { format?: unknown } | null)?.format;
  if (format !== FORMAT) throw new PackError(`format de pack non pris en charge : ${String(format)}`);
  return data as Pack;
}

/**
 * Réunit des packs, du plus détaillé au moins détaillé : à identifiant égal, le premier l'emporte.
 * Une action ne sert plus un objectif qu'un pack précédent décrit déjà. Les valeurs absentes d'un objectif sont prises au suivant.
 */
export function merge(packs: readonly Pack[]): Pack {
  const out: Pack = { format: FORMAT, validations: {}, unlocks: {}, locations: {}, events: {}, objectives: {}, actions: {} };
  for (const pack of packs) {
    const known = new Set(Object.keys(out.objectives));
    for (const [id, action] of Object.entries(pack.actions)) {
      const contributes = action.contributes.filter((c) => !known.has(c.objective));
      // Une action sans contribution propre (activité, lot E) reste : la chambre forte ou le mode *Farm* s'en servent.
      if (contributes.length > 0 || action.contributes.length === 0) out.actions[id] ??= { ...action, contributes };
    }
    out.validations = { ...pack.validations, ...out.validations };
    out.unlocks = { ...pack.unlocks, ...out.unlocks };
    out.locations = { ...pack.locations, ...out.locations };
    out.events = { ...pack.events, ...out.events };
    if (pack.festivals) out.festivals = { ...pack.festivals, ...out.festivals };
    const objectives = { ...pack.objectives, ...out.objectives };
    for (const id of known) {
      const values = pack.objectives[id]?.values;
      if (values && !objectives[id]!.values) objectives[id] = { ...objectives[id]!, values };
    }
    out.objectives = objectives;
  }
  return out;
}

/** Entrée d'une table du pack ; une référence inconnue est une erreur, jamais un silence. */
export function get<T>(table: Record<string, T>, key: string, kind: string): T {
  if (!Object.hasOwn(table, key)) throw new PackError(`${kind} inconnu : ${key}`);
  return table[key] as T;
}

/** Feuilles d'une condition. */
export function leaves(c: Condition): string[] {
  if (typeof c === "string") return [c];
  return ("all" in c ? c.all : c.any).flatMap(leaves);
}

/** Feuilles sans lesquelles la condition ne peut pas être vraie. */
export function required(c: Condition): Set<string> {
  if (typeof c === "string") return new Set([c]);
  if ("all" in c) return new Set(c.all.flatMap((x) => [...required(x)]));
  const [first, ...rest] = c.any.map(required);
  return new Set([...(first ?? [])].filter((x) => rest.every((s) => s.has(x))));
}
