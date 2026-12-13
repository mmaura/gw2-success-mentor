/** Choix de la prochaine action (docs/ENGINE.md §5, D63). */
import type { ActionState, Gain, Reason } from "./actions.ts";
import type { Context } from "./facts.ts";
import { NOTHING, ranks, worthOf, type Worth } from "./goal.ts";
import type { ObjectiveStates } from "./objectives.ts";
import { get, type Pack } from "./pack.ts";
import { periodAt, windowsBefore } from "./schedule.ts";

/** Pourquoi cette action. */
export type Why =
  | { code: "FOR_FAVORITES"; objectives: string[] }
  | { code: "FOR_GOAL"; value: string; worth: Worth }
  | { code: "IN_PASSING"; objectives: string[] }
  | { code: "CHOSEN" }
  | { code: "SAME_PLACE"; place: string }
  | { code: "EVENT_OPEN" | "EVENT_SOON"; from: number; until: number }
  | { code: "NEAREST_META"; objective: string; left: number | null }
  | { code: "COMPLETES_OBJECTIVES"; objectives: string[] }
  | { code: "ADVANCES_OBJECTIVES"; gains: Gain[] }
  | { code: "UNLOCKS_ACTIONS"; count: number }
  | { code: "BEFORE_RESET"; chances: number; until: number };

/** Pourquoi pas cette action. `RANKED_AFTER` : premier critère qui la place derrière. */
export type WhyNot =
  | Reason
  | { code: "REFUSED"; until: number | null }
  | { code: "NOT_FAVORITE" | "NOT_GOAL" }
  | { code: "OTHER_PLACE"; place: string }
  | { code: "RANKED_AFTER"; criterion: "CHOSEN" | "EVENT_FIRST" | "EVENT_ORDER" | Criterion };

type Criterion = "FAVORITE" | "URGENCY" | "PRIORITY" | "GOAL" | "PASSING" | "CERTAINTY" | "COMPLETES_OBJECTIVES" | "UNLOCKS_ACTIONS" | "PLACE_KNOWN" | "ORDER";

export interface Proposal {
  state: ActionState;
  place: string;
  why: Why[];
  /** Ce qui reste incertain, à afficher avec la proposition. */
  reserves: (Reason | { code: "PLACE_UNKNOWN" })[];
  /** Règle qui l'a désignée. */
  because: "CHOSEN" | "EVENT_OPEN" | "EVENT_SOON" | "SAME_PLACE" | "NEAREST_META";
}

export interface Upcoming {
  action: string;
  from: number;
  /** Occasions avant la remise d'un favori périodique qu'il est seul à servir (D99). */
  chances?: number;
}

export interface Choice {
  next: Proposal | null;
  /** Ce qui se fait aussi au même lieu, du meilleur au moins bon. */
  nearby: ActionState[];
  /** Deux au plus, chacune dans un autre lieu. */
  alternatives: Proposal[];
  /** Premier retour prévu parmi les actions qui n'attendent plus que l'heure. */
  upcoming: Upcoming | null;
  /** Chaque autre action utile, et pourquoi elle n'est pas la prochaine. */
  discarded: { action: string; reasons: WhyNot[] }[];
  /** Selon le but du joueur. `worth` : gain de chaque action qui en rapporte ; vide : aucune action faisable ne le sert. */
  goal: { value: string; worth: ReadonlyMap<string, Worth> } | null;
}

/** Comparaison ; négatif : `a` passe avant `b`. */
type Order<T> = (a: T, b: T) => number;

const LEAD_MINUTES = 10;

interface Candidate {
  state: ActionState;
  place: string;
  /** Distance du méta à son achèvement. */
  left: number;
  meta: string;
  completes: string[];
  advances: Gain[];
  frees: number;
  located: boolean;
  guided: boolean;
  worth: Worth;
  /** Rang selon le but ; nul sans but. */
  ranks: [number, number];
  started: boolean;
  /** Objectifs remplis en passant (D87). */
  passing: number;
  /** Rang du meilleur favori servi (`Context.priority`) ; sans favori : infini. */
  rank: number;
  /** Occasions avant la remise (D99) ; infini sauf événement irremplaçable d'un favori périodique. */
  chances: number;
  /** Fin de la période qui fixe `chances`. */
  deadline: number;
}

export function choose(pack: Pack, context: Context, objectives: ObjectiveStates, actions: readonly ActionState[]): Choice {
  const { now, goal } = context;
  const wanted = new Set([...context.active, ...(context.favorites ?? [])]);
  const lead = (context.leadMinutes ?? LEAD_MINUTES) * 60_000;
  const refused = new Map((context.refusals ?? []).filter((r) => r.until === null || r.until > now).map((r) => [r.action, r.until]));
  const parents = parentsOf(pack, objectives);
  const demand = demandOf(actions);

  const isSoon = (s: ActionState): boolean => waitsFor(s, ["EVENT_CLOSED"]) && s.window !== undefined && s.window.from - now <= lead;
  const isOpen = (s: ActionState): boolean => proposable(s) && s.window !== undefined;

  // Action sans guide, sans lieu ni événement : simple rappel de l'objectif, ni un moyen d'y aller, ni un remplaçant (D99).
  const loose = (s: ActionState): boolean => {
    const a = get(pack.actions, s.action, "action");
    return a.guide === false && a.location === undefined && a.event === undefined;
  };
  // Un événement ne presse que s'il est le seul moyen d'avancer : rien d'autre, faisable sans horaire, ne le remplace (D69).
  const anytime = new Set(actions.filter((s) => !refused.has(s.action) && proposable(s) && s.window === undefined && !loose(s)).flatMap(targets));
  const presses = (s: ActionState): boolean => targets(s).some((t) => !anytime.has(t));
  // Un rappel n'est proposé que si aucune autre action, faisable ou qui n'attend que l'heure, ne sert l'objectif.
  const served = new Set(actions.filter((s) => !refused.has(s.action) && !loose(s) && (proposable(s) || waitsFor(s, ["EVENT_CLOSED"]))).flatMap(targets));
  const useful = (s: ActionState): boolean => !loose(s) || targets(s).some((t) => !served.has(t));
  const rankOf = (s: ActionState): number => Math.min(...s.favorites.map((f) => context.priority?.[f] ?? 0));
  // Événements qui servent encore : faisables ou qui n'attendent que l'heure.
  const timedLeft = actions.filter((s) => !refused.has(s.action) && s.window !== undefined && (proposable(s) || waitsFor(s, ["EVENT_CLOSED"])));
  const chancesOf = chancesIn(pack, context, timedLeft, presses, (f) => anytime.has(f));

  const candidates = actions
    .filter((s) => !refused.has(s.action) && useful(s) && (proposable(s) || (isSoon(s) && presses(s))))
    .map((state): Candidate => ({ ...describe(pack, context, wanted, objectives, parents, demand, state), rank: rankOf(state), ...chancesOf(state) }));
  // Tant qu'un favori est faisable, la prochaine action est un favori, quitte à changer de lieu (D74).
  const favored = candidates.some((c) => c.state.favorites.length > 0);
  // De même pour le but, tant qu'une action le sert ; les favoris d'abord (D78).
  const paying = candidates.some((c) => c.worth.next > 0);
  const eligible = (c: Candidate): boolean => (favored ? c.state.favorites.length > 0 : !paying || c.worth.next > 0);
  const doable = candidates.filter((c) => proposable(c.state)).sort(inPlace);
  const events = candidates.filter((c) => (isOpen(c.state) || isSoon(c.state)) && presses(c.state));

  const propose = (c: Candidate, because: Proposal["because"]): Proposal => ({
    state: c.state, place: c.place, because, why: whyOf(c, because, context), reserves: reservesOf(c),
  });
  const known = new Map(candidates.map((c) => [c.state, c]));
  const pressing = new Set(events);

  const timed = (c: Candidate): Proposal => propose(c, isSoon(c.state) ? "EVENT_SOON" : "EVENT_OPEN");

  /** Meilleure proposition de chaque autre lieu, dans l'ordre : but du joueur, événement ouvert ou qui va ouvrir, puis méta le plus avancé. */
  function elsewhere(here: string | undefined, keep: (c: Candidate) => boolean): Proposal[] {
    const opening = events.filter((c) => c.place !== here && keep(c)).sort(byEvent).map((c) => ({ c, p: timed(c) }));
    const places = [...Map.groupBy(doable.filter((c) => c.place !== here && keep(c)), (c) => c.place).values()]
      .sort(byPlace)
      .map((group) => ({ c: group[0]!, p: propose(group[0]!, "NEAREST_META") }));
    const seen = new Set<string>();
    const all = [...opening, ...places];
    // Un événement qui ouvre ne l'emporte sur le but qu'à gain égal.
    if (goal) all.sort((a, b) => byFavorite(a.c, b.c) || byGoal(a.c, b.c));
    return all.map(({ p }) => p).filter((p) => !seen.has(p.place) && seen.add(p.place));
  }

  const chosenByPlayer = candidates.find((c) => c.state.action === context.chosen);
  // Un événement qui reste seul à servir un favori avant sa remise passe avant le lieu courant (D99).
  const urgent = events.filter((c) => Number.isFinite(c.chances) && eligible(c)).sort(byEvent)[0];
  const eventHere = events.filter((c) => c.place === context.place && eligible(c)).sort(byClosing)[0];
  const actionHere = doable.find((c) => c.place === context.place && eligible(c));
  const next = chosenByPlayer ? propose(chosenByPlayer, "CHOSEN") : urgent ? timed(urgent) : eventHere ? timed(eventHere) : actionHere ? propose(actionHere, "SAME_PLACE") : (elsewhere(context.place, eligible)[0] ?? null);
  return {
    next,
    nearby: next ? doable.filter((c) => c.place === next.place && c.state !== next.state).map((c) => c.state) : [],
    alternatives: next ? alternativesTo(next) : [],
    // Ce qui sert le mode ou les favoris, s'il y en a (D99).
    upcoming: upcomingOf(actions.filter((s) => !refused.has(s.action) && (!favored || s.favorites.length > 0)), now, chancesOf),
    discarded: actions.filter((s) => s !== next?.state).map((s) => ({ action: s.action, reasons: whyNot(s) })),
    goal: goal ? { value: goal.value, worth: new Map(candidates.filter((c) => c.worth.next > 0).map((c) => [c.state.action, c.worth])) } : null,
  };

  /** D'abord un favori que la prochaine action ne sert pas, puis un non-favori ; sinon les meilleurs autres lieux. */
  function alternativesTo(chosen: Proposal): Proposal[] {
    const any = elsewhere(chosen.place, () => true);
    if (!favored) return any.slice(0, 2);
    const served = new Set(chosen.state.favorites);
    const other = elsewhere(chosen.place, (c) => c.state.favorites.some((f) => !served.has(f)))[0] ?? elsewhere(chosen.place, (c) => c.state.favorites.length > 0)[0];
    const free = elsewhere(chosen.place, (c) => c.state.favorites.length === 0 && c.place !== other?.place)[0];
    const picked = [other, free].filter((p) => p !== undefined);
    const taken = new Set(picked.map((p) => p.place));
    return [...picked, ...any.filter((p) => !taken.has(p.place))].slice(0, 2);
  }

  function whyNot(s: ActionState): WhyNot[] {
    const until = refused.get(s.action);
    if (until !== undefined) return [{ code: "REFUSED", until }];
    const c = known.get(s);
    if (!c || !next) return s.reasons;
    if (next.because === "CHOSEN") return [{ code: "RANKED_AFTER", criterion: "CHOSEN" }];
    if (!eligible(c)) return [{ code: favored ? "NOT_FAVORITE" : "NOT_GOAL" }];
    if (c.place !== next.place) return [{ code: "OTHER_PLACE", place: c.place }];
    const chosen = known.get(next.state)!;
    if (next.because === "EVENT_OPEN" || next.because === "EVENT_SOON") return [{ code: "RANKED_AFTER", criterion: pressing.has(c) ? "EVENT_ORDER" : "EVENT_FIRST" }];
    // Même lieu, sans événement : ce candidat est donc réalisable, ou attend une heure déjà donnée.
    if (!proposable(s)) return s.reasons;
    return [{ code: "RANKED_AFTER", criterion: CRITERIA.find(([, order]) => order(chosen, c) !== 0)?.[0] ?? "ORDER" }];
  }
}

/** Ce qu'une action fait avancer : objectif, ou élément précis d'un objectif. */
const targets = (s: ActionState): string[] =>
  s.gains.flatMap((g) => (g.elements ? g.elements.map((e) => `${g.objective}#${e}`) : [g.objective]));

const proposable = (s: ActionState): boolean => s.class === "READY" || s.class === "UNCERTAIN";

/** Seule l'heure manque : rien d'autre ne bloque et rien n'est inconnu. */
function waitsFor(s: ActionState, codes: Reason["code"][]): boolean {
  const harmless: Reason["code"][] = ["EVENT_VARIABLE", "LIMIT_UNKNOWN", "NO_GUIDE"];
  return s.reasons.some((r) => codes.includes(r.code)) && s.reasons.every((r) => codes.includes(r.code) || harmless.includes(r.code));
}

/** Le moins d'occasions avant la remise d'abord (D99), puis le plus tôt. */
function upcomingOf(actions: readonly ActionState[], now: number, chancesOf: (s: ActionState) => { chances: number }): Upcoming | null {
  const found = actions
    .filter((s) => waitsFor(s, ["EVENT_CLOSED", "LIMIT_REACHED"]))
    .flatMap((s): Upcoming[] => {
      const times = s.reasons.flatMap((r) => (r.code === "EVENT_CLOSED" || r.code === "LIMIT_REACHED" ? [r.until] : []));
      const known = times.filter((t) => t !== null);
      const { chances } = chancesOf(s);
      return known.length === times.length ? [{ action: s.action, from: Math.max(...known), ...(Number.isFinite(chances) ? { chances } : {}) }] : [];
    })
    .filter((u) => u.from > now);
  const left = (u: Upcoming): number => u.chances ?? Infinity;
  return found.sort((a, b) => by(left)(a, b) || a.from - b.from || compare(a.action, b.action))[0] ?? null;
}

/**
 * Occasions avant la remise (D99). Pour chaque favori périodique que rien de faisable sans horaire ne remplace : fenêtres, d'ici
 * sa remise, de tous les événements à horaire qui le servent, fenêtre en cours comprise. Un événement qui presse prend le plus
 * petit total de ses favoris ; sinon infini.
 */
function chancesIn(
  pack: Pack, { now, favorites }: Context, actions: readonly ActionState[], presses: (s: ActionState) => boolean, replaced: (objective: string) => boolean,
): (s: ActionState) => { chances: number; deadline: number } {
  const wanted = new Set(favorites ?? []);
  const none = { chances: Infinity, deadline: Infinity };
  const cycleOf = (s: ActionState) => {
    const event = get(pack.actions, s.action, "action").event;
    return event === undefined ? undefined : pack.events[event]?.cycle;
  };
  const deadlineOf = (f: string): number | undefined => {
    const reset = wanted.has(f) && !replaced(f) ? pack.objectives[f]?.reset : undefined;
    return reset ? periodAt(reset.period, reset.at, now).until : undefined;
  };
  const totals = new Map<string, { chances: number; deadline: number }>();
  for (const s of actions) {
    const cycle = cycleOf(s);
    if (!cycle) continue;
    for (const f of s.favorites) {
      const deadline = deadlineOf(f);
      if (deadline === undefined) continue;
      const total = totals.get(f) ?? { chances: 0, deadline };
      totals.set(f, { chances: total.chances + windowsBefore(cycle, now, deadline), deadline });
    }
  }
  return (s) => {
    if (!cycleOf(s) || !presses(s)) return none;
    return s.favorites.flatMap((f) => totals.get(f) ?? []).sort((a, b) => a.chances - b.chances || a.deadline - b.deadline)[0] ?? none;
  };
}

/** Métas inachevés dont chaque objectif est membre. */
function parentsOf(pack: Pack, objectives: ObjectiveStates): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const [id, o] of Object.entries(pack.objectives)) {
    if (objectives.get(id)?.status === "ACHIEVED") continue;
    for (const m of o.members ?? []) out.set(m, [...(out.get(m) ?? []), id]);
  }
  return out;
}

/** Combien d'actions attendent chaque accès ou objectif. */
function demandOf(actions: readonly ActionState[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const s of actions) {
    const keys = s.reasons.flatMap((r) => ("unlock" in r ? [`unlock:${r.unlock}`] : "objective" in r ? [`objective:${r.objective}`] : []));
    for (const key of new Set(keys)) out.set(key, (out.get(key) ?? 0) + 1);
  }
  return out;
}

function describe(pack: Pack, { goal }: Context, wanted: ReadonlySet<string>, objectives: ObjectiveStates, parents: Map<string, string[]>, demand: Map<string, number>, state: ActionState): Omit<Candidate, "rank" | "chances" | "deadline"> {
  const action = get(pack.actions, state.action, "action");
  const location = action.location ?? (action.event === undefined ? undefined : pack.events[action.event]?.location);
  const metas = state.gains.flatMap((g) => parents.get(g.objective) ?? [g.objective]);
  const missing = (id: string): number => {
    const o = objectives.get(id);
    return !o || o.current === null ? Infinity : o.target - o.current;
  };
  // Un événement ou une action limitée ne se fait qu'une fois à la fois ; le reste se fait jusqu'au bout.
  const once = action.event !== undefined || action.repeat.limit !== "UNLIMITED";
  const yields = (g: Gain): number => {
    const step = action.contributes.find((c) => c.objective === g.objective && !c.element)?.amount;
    return once && step !== undefined ? Math.min(step, g.remaining ?? 0) : (g.remaining ?? 0);
  };
  // Sans guide, plusieurs étapes restantes ne se font pas d'un coup.
  const whole = (g: Gain): boolean => action.guide !== false || g.remaining === 1;
  const completes = state.gains.filter((g) => whole(g) && yields(g) > 0 && yields(g) >= missing(g.objective)).map((g) => g.objective);
  // Sans guide, seule la prochaine étape est tenue pour sûre.
  const advances = goal === undefined ? [] : state.gains.flatMap((g) => {
    const from = objectives.get(g.objective)?.current ?? null;
    return from === null || g.remaining === null ? [] : [{ objective: g.objective, from, to: from + (whole(g) ? yields(g) : 1) }];
  });
  const worth = goal === undefined ? NOTHING : worthOf(pack, objectives, parents, wanted, goal, advances);
  const freed = [...(action.unlocks ?? []).map((u) => `unlock:${u.unlock}`), ...completes.map((id) => `objective:${id}`)];
  return {
    state,
    place: location === undefined ? `objective:${metas[0] ?? state.action}` : `map:${get(pack.locations, location, "lieu").map}`,
    left: Math.min(...metas.map(missing)),
    meta: [...metas].sort((a, b) => by(missing)(a, b) || compare(a, b))[0] ?? state.action,
    completes,
    advances: state.gains.filter((g) => !completes.includes(g.objective)),
    frees: [...new Set(freed)].reduce((sum, key) => sum + (demand.get(key) ?? 0), 0),
    located: location !== undefined,
    guided: action.guide !== false,
    worth,
    ranks: goal === undefined ? [0, 0] : ranks(goal, worth),
    started: state.gains.some((g) => (objectives.get(g.objective)?.current ?? 0) > 0),
    passing: state.passing.length,
  };
}

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** Premier critère qui départage. */
const ordered = <T>(...orders: Order<T>[]): Order<T> => (a, b) => {
  for (const order of orders) {
    const r = order(a, b);
    if (r !== 0) return r;
  }
  return 0;
};

/** Du plus petit au plus grand. Deux infinis sont égaux. */
const by = <T>(value: (x: T) => number): Order<T> => (a, b) => {
  const x = value(a), y = value(b);
  return x < y ? -1 : x > y ? 1 : 0;
};

const byId: Order<Candidate> = (a, b) => compare(a.state.action, b.state.action);

const byFavorite: Order<Candidate> = by((c) => (c.state.favorites.length > 0 ? 0 : 1));
/** Le moins d'occasions avant la remise d'abord (D99). */
const byUrgency: Order<Candidate> = by((c) => c.chances);
/** Priorité du mode (D88, D99). */
const byRank: Order<Candidate> = by((c) => c.rank);
/** Certain avant incertain, avant « en passant » (D99). */
const byCertainty: Order<Candidate> = by((c) => (c.state.class === "READY" ? 0 : 1));
const byGoal = ordered<Candidate>(by((c) => -c.ranks[0]), by((c) => -c.ranks[1]));
/** À gain égal, ce qui remplit le plus d'objectifs en passant (D87). */
const byPassing: Order<Candidate> = by((c) => -c.passing);

/** Critères 4 et 5, dans l'ordre. */
const CRITERIA: [Criterion, Order<Candidate>][] = [
  ["FAVORITE", byFavorite],
  ["URGENCY", byUrgency],
  ["PRIORITY", byRank],
  ["GOAL", byGoal],
  ["CERTAINTY", byCertainty],
  ["PASSING", byPassing],
  ["COMPLETES_OBJECTIVES", by((c) => -c.completes.length)],
  ["UNLOCKS_ACTIONS", by((c) => -c.frees)],
  ["PLACE_KNOWN", by((c) => (c.located ? 0 : 1))],
  ["ORDER", byId],
];
const inPlace = ordered(...CRITERIA.map(([, order]) => order));
/** Événements : le moins d'occasions d'abord, puis ouvert avant à venir, puis fermeture ou ouverture la plus proche. */
const byEvent = ordered<Candidate>(
  byUrgency,
  by((c) => (proposable(c.state) ? 0 : 1)),
  by((c) => (proposable(c.state) ? c.state.window?.until : c.state.window?.from) ?? Infinity),
  inPlace,
);
const byClosing = ordered<Candidate>(by((c) => c.state.window?.until ?? Infinity), inPlace);
const byPlace = ordered<Candidate[]>(
  (a, b) => byFavorite(a[0]!, b[0]!),
  (a, b) => byUrgency(a[0]!, b[0]!),
  (a, b) => byRank(a[0]!, b[0]!),
  (a, b) => byGoal(a[0]!, b[0]!),
  (a, b) => byCertainty(a[0]!, b[0]!),
  (a, b) => byPassing(a[0]!, b[0]!),
  // Sans guide, « une étape restante » ne dit pas si elle est facile : le guidé d'abord, puis ce qui est commencé.
  by((g) => (g.some((c) => c.guided) ? 0 : 1)),
  by((g) => (g.some((c) => c.guided || c.started) ? 0 : 1)),
  by((g) => Math.min(...(g.some((c) => c.guided) ? g.filter((c) => c.guided) : g).map((c) => c.left))),
  by((g) => -g.length),
  (a, b) => compare(a[0]!.place, b[0]!.place),
);

function whyOf(c: Candidate, because: Proposal["because"], { place: here, goal }: Context): Why[] {
  const why: Why[] = because === "CHOSEN" ? [{ code: "CHOSEN" }] : [];
  if (c.state.favorites.length > 0) why.push({ code: "FOR_FAVORITES", objectives: c.state.favorites });
  if (goal && c.worth.next > 0) why.push({ code: "FOR_GOAL", value: goal.value, worth: c.worth });
  if (c.state.favorites.length > 0 && c.state.passing.length > 0) why.push({ code: "IN_PASSING", objectives: c.state.passing });
  const { window } = c.state;
  if (because === "CHOSEN" && window) why.push({ code: proposable(c.state) ? "EVENT_OPEN" : "EVENT_SOON", ...window });
  if ((because === "EVENT_OPEN" || because === "EVENT_SOON") && window) why.push({ code: because, ...window });
  if (Number.isFinite(c.chances)) why.push({ code: "BEFORE_RESET", chances: c.chances, until: c.deadline });
  if (c.place === here) why.push({ code: "SAME_PLACE", place: c.place });
  if (because === "NEAREST_META" && !c.state.gains.some((g) => g.objective === c.meta)) why.push({ code: "NEAREST_META", objective: c.meta, left: Number.isFinite(c.left) ? c.left : null });
  if (c.completes.length > 0) why.push({ code: "COMPLETES_OBJECTIVES", objectives: c.completes });
  if (c.advances.length > 0) why.push({ code: "ADVANCES_OBJECTIVES", gains: c.advances });
  if (c.frees > 0) why.push({ code: "UNLOCKS_ACTIONS", count: c.frees });
  return why;
}

function reservesOf(c: Candidate): Proposal["reserves"] {
  const doubts = c.state.reasons.filter((r) => r.code === "EVENT_VARIABLE" || r.code === "LIMIT_UNKNOWN" || r.code === "NO_GUIDE" || r.code === "OFFER_UNKNOWN" || r.code === "FESTIVAL_UNKNOWN");
  return [...doubts, ...c.state.reserves, ...(c.located ? [] : [{ code: "PLACE_UNKNOWN" as const }])];
}
