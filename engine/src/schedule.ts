/** Horaires cycliques (D32) et limites périodiques (R08). Heures en millisecondes UTC. */
import { PackError, type Cycle } from "./pack.ts";

export interface Window {
  from: number;
  until: number;
}

const MINUTE = 60_000;
const DAY = 1440;

/** Fenêtre en cours, sinon la prochaine ; `null` si l'événement n'ouvre jamais. */
export function windowAt(cycle: Cycle, now: number): Window | null {
  const midnight = Math.floor(now / (DAY * MINUTE)) * DAY;
  const day = openings(cycle);
  const merged: Window[] = [];
  // La veille et le lendemain : une fenêtre peut franchir minuit.
  for (const shift of [-DAY, 0, DAY, 2 * DAY]) {
    for (const [a, b] of day) {
      const from = (midnight + shift + a) * MINUTE;
      const until = (midnight + shift + b) * MINUTE;
      const last = merged.at(-1);
      if (last && last.until === from) last.until = until;
      else merged.push({ from, until });
    }
  }
  return merged.find((w) => w.until > now) ?? null;
}

/** Occasions d'ici `until` : fenêtre en cours comprise, et chaque fenêtre qui ouvre avant `until`. */
export function windowsBefore(cycle: Cycle, now: number, until: number): number {
  let n = 0;
  for (let w = windowAt(cycle, now); w !== null && w.from < until; w = windowAt(cycle, w.until)) n++;
  return n;
}

/** Ouvertures d'une journée, en minutes depuis 00:00 UTC. */
function openings({ lead, pattern }: Cycle): [number, number][] {
  for (const s of [...lead, ...pattern]) if (!(s.minutes > 0)) throw new PackError("segment d'horaire sans durée");
  const out: [number, number][] = [];
  let t = 0;
  function add(open: boolean, minutes: number): void {
    const end = Math.min(DAY, t + minutes);
    if (open && end > t) out.push([t, end]);
    t = end;
  }
  for (const s of lead) add(s.open, s.minutes);
  if (pattern.length === 0) return out;
  while (t < DAY) for (const s of pattern) add(s.open, s.minutes);
  return out;
}

/** Jours comptés depuis le 1er janvier 1970, un jeudi. */
const WEEKDAYS = ["THU", "FRI", "SAT", "SUN", "MON", "TUE", "WED"];

/** Début et fin de la période en cours. `DAY` : remise « HH:MM » ; `WEEK` : « MON HH:MM ». Heures UTC. */
export function periodAt(period: string | undefined, reset: string | undefined, now: number): Window {
  const m = /^(?:([A-Z]{3}) )?(\d\d):(\d\d)$/.exec(reset ?? "");
  const weekday = m?.[1] === undefined ? -1 : WEEKDAYS.indexOf(m[1]);
  const ok = m && (period === "DAY" ? m[1] === undefined : period === "WEEK" && weekday >= 0);
  if (!m || !ok) throw new PackError(`période non prise en charge : ${period} ${reset}`);
  const offset = (Math.max(0, weekday) * DAY + Number(m[2]) * 60 + Number(m[3])) * MINUTE;
  const length = (period === "WEEK" ? 7 : 1) * DAY * MINUTE;
  const from = Math.floor((now - offset) / length) * length + offset;
  return { from, until: from + length };
}
