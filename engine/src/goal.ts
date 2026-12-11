/** But du joueur (D78) : ce qu'une action rapporte. Le moteur ne connaît que des valeurs nommées par le contenu (I3). */
import type { ObjectiveStates } from "./objectives.ts";
import { get, type Pack } from "./pack.ts";

export interface Goal {
  /** Nom d'une valeur du contenu (`Objective.values`). */
  value: string;
  /** `NOW` : d'abord ce qui rapporte tout de suite ; `MOST` : d'abord le plus gros gain. */
  prefer: "NOW" | "MOST";
}

export interface Worth {
  /** Acquis en faisant l'action. */
  now: number;
  /** Plus gros gain que l'action rapproche ; jamais moins que `now`. */
  next: number;
}

/** Progression d'un objectif, avant et après l'action. */
export interface Advance {
  objective: string;
  from: number;
  to: number;
}

export const NOTHING: Worth = { now: 0, next: 0 };

/** `parents` : métas inachevés par membre ; `wanted` : ceux qui comptent. */
export function worthOf(
  pack: Pack, states: ObjectiveStates, parents: ReadonlyMap<string, readonly string[]>, wanted: ReadonlySet<string>, goal: Goal, advances: readonly Advance[],
): Worth {
  const values = (id: string): { tier: number; value: number }[] => {
    const { tiers, values: all } = get(pack.objectives, id, "objectif");
    return tiers.map((tier, i) => ({ tier, value: all?.[goal.value]?.[i] ?? 0 }));
  };
  const above = (id: string): string[] => (parents.get(id) ?? []).filter((p) => wanted.has(p));
  const paid = (id: string, from: number, to: number): number => values(id).reduce((sum, x) => sum + (x.tier > from && x.tier <= to ? x.value : 0), 0);
  const nearest = (id: string, from: number): number => values(id).find((x) => x.tier > from && x.value > 0)?.value ?? 0;

  // Achever le dernier membre d'un méta l'achève aussi.
  let now = 0;
  const reached = new Map(advances.map((a) => [a.objective, a.to]));
  const finished: string[] = [];
  const finish = (id: string, to: number): void => void (to >= (states.get(id)?.target ?? Infinity) && finished.push(id));
  for (const { objective, from, to } of advances) {
    now += paid(objective, from, to);
    finish(objective, to);
  }
  const handled = new Set<string>();
  for (let id = finished.pop(); id !== undefined; id = finished.pop()) {
    if (handled.has(id)) continue;
    handled.add(id);
    for (const p of above(id)) {
      const from = reached.get(p) ?? states.get(p)?.current ?? null;
      if (from === null) continue;
      reached.set(p, from + 1);
      now += paid(p, from, from + 1);
      finish(p, from + 1);
    }
  }

  // À défaut de gain propre, celui du méta que l'action rapproche.
  let next = Math.max(0, ...advances.map((a) => nearest(a.objective, a.from)));
  if (next === 0) {
    const seen = new Set<string>();
    const queue = advances.flatMap((a) => above(a.objective));
    for (let id = queue.pop(); id !== undefined; id = queue.pop()) {
      if (seen.has(id)) continue;
      seen.add(id);
      const from = states.get(id)?.current ?? null;
      if (from !== null) next = Math.max(next, nearest(id, from));
      queue.push(...above(id));
    }
  }
  return { now, next: Math.max(now, next) };
}

/** Du plus important au moins important. */
export const ranks = ({ prefer }: Goal, { now, next }: Worth): [number, number] => (prefer === "NOW" ? [now, next] : [next, now]);
