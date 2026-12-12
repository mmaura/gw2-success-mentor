/** « Dans l'heure » : événements à horaire connu, en cours ou qui ouvrent bientôt (D86). */
import { windowAt } from "../../../engine/src/index.ts";
import type { Content } from "./content.ts";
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
}

/** Événements en cours, puis ceux qui ouvrent avant `now + horizon`, par heure d'ouverture. */
export function slotsAt(content: Content, now: number, horizon = HORIZON): Slot[] {
  const out: Slot[] = [];
  for (const [id, event] of Object.entries(content.pack.events)) {
    if (!event.cycle) continue;
    const window = windowAt(event.cycle, now);
    if (!window || window.from > now + horizon) continue;
    const map = content.locations[event.location]?.map;
    const spot = waypointsAt(content, event.location);
    out.push({
      event: id,
      name: name(content, `events.${id}`),
      ...(map === undefined ? {} : { map: placeName(content, `map:${map}`) }),
      from: window.from,
      until: window.until,
      running: window.from <= now,
      probable: event.confidence !== "VERIFIED",
      ...(spot.sorted && spot.list[0] ? { waypoint: spot.list[0] } : {}),
      achievements: [...new Set(Object.values(content.pack.actions).filter((a) => a.event === id).flatMap((a) => a.contributes.map((c) => c.objective)))],
    });
  }
  return out.sort((a, b) => a.from - b.from || a.name.localeCompare(b.name));
}
