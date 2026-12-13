/** « Dans l'heure » : événements à horaire connu, en cours ou qui ouvrent bientôt (D86) ; liste du mode *Farm* (D88). */
import { farm, windowAt, type ActionState, type Window } from "../../../engine/src/index.ts";
import type { Content } from "./content.ts";
import { familyOf, type Family } from "./filters.ts";
import { name, placeName, waypointsAt, type Waypoint } from "./view.ts";

export const HORIZON = 60 * 60_000;

export interface Slot {
  event: string;
  name: string;
  /** Nom de la carte, si le lieu est connu. */
  map?: string;
  from: number;
  until: number;
  running: boolean;
  /** Horaire non vérifié (`confidence` autre que `VERIFIED`). */
  probable: boolean;
  /** Le plus proche de l'événement ; absent si sa position est inconnue et que la carte en a plusieurs. */
  waypoint?: Waypoint;
  /** Succès que l'événement fait avancer, d'après les actions du pack, dans l'ordre du pack. */
  achievements: string[];
  /** Récompenses garanties de l'activité (D97), nommées dans la langue si l'objet est connu. */
  rewards: { name: string; qty: string; limit?: "DAY" | "WEEK" }[];
  /** Méta-événement, world boss, convergence ou événement d'un guide (`filters.ts`). */
  family: Family;
}

/** Événements en cours, puis ceux qui ouvrent avant `now + horizon`, par heure d'ouverture. */
/** Horizon du mode *Farm* : trois heures. */
export const FARM_HORIZON = 3 * HORIZON;

function slotOf(content: Content, id: string, window: Window, now: number): Slot {
  const event = content.pack.events[id]!;
  const map = content.locations[event.location]?.map;
  const spot = waypointsAt(content, event.location);
  return {
    event: id,
    name: name(content, `events.${id}`),
    family: familyOf(content, id),
    ...(map === undefined ? {} : { map: placeName(content, `map:${map}`) }),
    from: window.from,
    until: window.until,
    running: window.from <= now,
    probable: event.confidence !== "VERIFIED",
    ...(spot.sorted && spot.list[0] ? { waypoint: spot.list[0] } : {}),
    achievements: [...new Set(Object.values(content.pack.actions).filter((a) => a.event === id).flatMap((a) => a.contributes.map((c) => c.objective)))],
    rewards: (content.activities?.[id]?.rewards ?? []).map((r) => ({
      name: (r.item !== undefined && content.texts[`items.${r.item}.title`]) || r.name, qty: r.qty, ...(r.limit ? { limit: r.limit } : {}),
    })),
  };
}

/** Une activité (lot E) n'y figure que si elle fait avancer un objectif ; toutes les activités sont dans le mode *Farm*. */
export function slotsAt(content: Content, now: number, horizon = HORIZON): Slot[] {
  const out: Slot[] = [];
  for (const [id, event] of Object.entries(content.pack.events)) {
    if (!event.cycle) continue;
    if (content.activities?.[id] && (content.pack.actions[id]?.contributes.length ?? 0) === 0) continue;
    const window = windowAt(event.cycle, now);
    if (!window || window.from > now + horizon) continue;
    out.push(slotOf(content, id, window, now));
  }
  return out.sort((a, b) => a.from - b.from || a.name.localeCompare(b.name));
}

/** Mode *Farm* (D88) : activités dans l'ordre du moteur (`farm()`). */
export function farmSlots(content: Content, states: readonly ActionState[], now: number, horizon = FARM_HORIZON): Slot[] {
  return farm(content.pack, Object.keys(content.activities ?? {}), states, now, horizon).map((f) => slotOf(content, f.action, f.window, now));
}

/** Types d'activité de la page « Horaires » (D98), dans l'ordre d'affichage. */
export const TIMER_KINDS = ["WORLD_BOSS", "META_EVENT", "CONVERGENCE"] as const;
export type TimerKind = (typeof TIMER_KINDS)[number];

/** Page « Horaires » (D98) : toutes les activités à horaire, objectif servi ou non ; par type, en cours puis par ouverture. */
export function timersAt(content: Content, now: number): { kind: TimerKind; slots: Slot[] }[] {
  return TIMER_KINDS.map((kind) => ({
    kind,
    slots: Object.entries(content.activities ?? {})
      .filter(([, a]) => a.kind === kind)
      .flatMap(([id]) => {
        const cycle = content.pack.events[id]?.cycle;
        const window = cycle && windowAt(cycle, now);
        return window ? [slotOf(content, id, window, now)] : [];
      })
      .sort((a, b) => a.from - b.from || a.name.localeCompare(b.name)),
  })).filter((g) => g.slots.length > 0);
}
