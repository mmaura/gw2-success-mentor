/**
 * Mode *Farm* (D88) : activités à horaire (méta-événements, world boss, convergences), sans objectif à atteindre.
 * Ordre explicite (I5) : d'abord celles en cours, celle qui remplit le plus en passant puis celle qui ferme le plus tôt ;
 * ensuite celles à venir dans l'horizon, la plus proche d'abord, puis celle qui remplit le plus ; enfin l'identifiant.
 */
import type { ActionState } from "./actions.ts";
import type { Pack } from "./pack.ts";
import { windowAt, type Window } from "./schedule.ts";

export interface FarmSlot {
  action: string;
  window: Window;
  open: boolean;
  /** Objectifs que l'activité fait avancer en passant (D87). */
  passing: string[];
}

export function farm(pack: Pack, activities: readonly string[], states: readonly ActionState[], now: number, horizon: number): FarmSlot[] {
  const gains = new Map(states.map((s) => [s.action, [...new Set(s.gains.map((g) => g.objective))]]));
  const slots = activities.flatMap((id): FarmSlot[] => {
    const event = pack.actions[id]?.event;
    const cycle = event === undefined ? undefined : pack.events[event]?.cycle;
    const window = cycle && windowAt(cycle, now);
    if (!window || window.from > now + horizon) return [];
    return [{ action: id, window, open: window.from <= now, passing: gains.get(id) ?? [] }];
  });
  return slots.sort((a, b) =>
    Number(b.open) - Number(a.open)
    || (a.open ? b.passing.length - a.passing.length || a.window.until - b.window.until : a.window.from - b.window.from || b.passing.length - a.passing.length)
    || (a.action < b.action ? -1 : a.action > b.action ? 1 : 0));
}
