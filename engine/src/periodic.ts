/** Objectifs périodiques (D81) : progression de la période en cours, programme du jour, proposition selon le but. Festivals (D83). */
import type { Facts, Context } from "./facts.ts";
import type { Truth } from "./logic.ts";
import type { ObjectiveStates } from "./objectives.ts";
import type { Objective, Pack } from "./pack.ts";
import { periodAt, type Window } from "./schedule.ts";

const DAY = 86_400_000;

export interface FestivalState {
  truth: Truth;
  /** Ouvert : fin probable ; fermé : prochaine ouverture connue, sinon absent. */
  until?: number;
  from?: number;
}

/**
 * Festival ouvert ? Le wiki ne donne que des jours : le jour d'ouverture et celui de fermeture restent inconnus.
 * Sans aucune édition connue, inconnu.
 */
export function festivalAt(pack: Pack, festival: string, now: number): FestivalState {
  const windows = (pack.festivals?.[festival]?.windows ?? []).map(([a, b]) => [Date.parse(`${a}T00:00Z`), Date.parse(`${b}T00:00Z`)] as const);
  if (windows.length === 0) return { truth: "UNKNOWN" };
  for (const [from, until] of windows) {
    if (now >= from + DAY && now < until) return { truth: "TRUE", until };
    if ((now >= from && now < from + DAY) || (now >= until && now < until + DAY)) return { truth: "UNKNOWN" };
  }
  const next = windows.map(([from]) => from).filter((from) => from > now).sort((a, b) => a - b)[0];
  return { truth: "FALSE", ...(next === undefined ? {} : { from: next }) };
}

export const periodOf = (o: Objective, now: number): Window | undefined => (o.reset ? periodAt(o.reset.period, o.reset.at, now) : undefined);

/** Sans la progression lue avant la remise en cours : la remise la ramène à zéro. */
export function current(pack: Pack, facts: Facts, now: number): Facts {
  const reading = facts.reading;
  if (!reading) return facts;
  const stale = Object.keys(reading.progress).filter((id) => {
    const o = pack.objectives[id];
    const period = o && periodOf(o, now);
    return period !== undefined && reading.at < period.from;
  });
  if (stale.length === 0) return facts;
  const progress = { ...reading.progress };
  for (const id of stale) delete progress[id];
  return { ...facts, reading: { ...reading, progress } };
}

/** Au programme de la période en cours ? Toujours vrai pour un objectif non périodique. */
export function offered(pack: Pack, facts: Facts, id: string, now: number): Truth {
  const o = pack.objectives[id];
  const period = o && periodOf(o, now);
  if (!period) return "TRUE";
  const offers = facts.offers;
  if (!offers || offers.at < period.from || offers.at > now) return "UNKNOWN";
  const listed = offers.listed[id];
  return listed === undefined ? "UNKNOWN" : listed ? "TRUE" : "FALSE";
}

/** Périodiques à proposer d'office : au programme, inachevés, et qui rapportent selon le but (« tout » : n'importe quelle valeur). */
export function periodicRoots(pack: Pack, facts: Facts, context: Context, states: ObjectiveStates): string[] {
  return Object.entries(pack.objectives)
    .filter(([id, o]) => o.reset && states.get(id)?.status !== "ACHIEVED" && offered(pack, facts, id, context.now) === "TRUE")
    .filter(([, o]) => o.festival === undefined || (festivalAt(pack, o.festival, context.now).truth === "TRUE" && !context.festivalsOff?.includes(o.festival)))
    .filter(([, o]) => Object.entries(o.values ?? {}).some(([name, values]) => (context.goal === undefined || context.goal.value === name) && values.some((v) => v > 0)))
    .map(([id]) => id);
}
