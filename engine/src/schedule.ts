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

/** Début et fin de la période en cours. */
export function periodAt(period: string | undefined, reset: string | undefined, now: number): Window {
  const m = /^(\d\d):(\d\d)$/.exec(reset ?? "");
  if (period !== "DAY" || !m) throw new PackError(`période non prise en charge : ${period} ${reset}`);
  const offset = (Number(m[1]) * 60 + Number(m[2])) * MINUTE;
  const length = DAY * MINUTE;
  const from = Math.floor((now - offset) / length) * length + offset;
  return { from, until: from + length };
}
