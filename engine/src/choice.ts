/** Choix de la prochaine action (docs/ENGINE.md §5, D63). */
import type { ActionState, Reason } from "./actions.ts";
import type { Context } from "./facts.ts";
import type { ObjectiveStates } from "./objectives.ts";
import { get, type Pack } from "./pack.ts";

export interface Proposal {
  state: ActionState;
  place: string;
  /** Règle qui l'a désignée. */
  because: "EVENT_OPEN" | "EVENT_SOON" | "SAME_PLACE" | "NEAREST_META";
}

export interface Upcoming {
  action: string;
  from: number;
}

export interface Choice {
  next: Proposal | null;
  /** Ce qui se fait aussi au même lieu, du meilleur au moins bon. */
  nearby: ActionState[];
  /** Deux au plus, chacune dans un autre lieu. */
  alternatives: Proposal[];
  /** Premier retour prévu parmi les actions qui n'attendent plus que l'heure. */
  upcoming: Upcoming | null;
}

/** Comparaison ; négatif : `a` passe avant `b`. */
type Order<T> = (a: T, b: T) => number;

const LEAD_MINUTES = 10;

interface Candidate {
  state: ActionState;
  place: string;
  /** Distance du méta à son achèvement. */
  left: number;
  completes: number;
  frees: number;
  located: boolean;
}

export function choose(pack: Pack, context: Context, objectives: ObjectiveStates, actions: readonly ActionState[]): Choice {
  const { now } = context;
  const lead = (context.leadMinutes ?? LEAD_MINUTES) * 60_000;
  const refused = new Set((context.refusals ?? []).filter((r) => r.until === null || r.until > now).map((r) => r.action));
  const parents = parentsOf(pack, objectives);
  const demand = demandOf(actions);

  const isSoon = (s: ActionState): boolean => waitsFor(s, ["EVENT_CLOSED"]) && s.window !== undefined && s.window.from - now <= lead;
  const isOpen = (s: ActionState): boolean => proposable(s) && s.window !== undefined;

  const candidates = actions
    .filter((s) => !refused.has(s.action) && (proposable(s) || isSoon(s)))
    .map((state): Candidate => describe(pack, objectives, parents, demand, state));
  const doable = candidates.filter((c) => proposable(c.state)).sort(inPlace);
  const events = candidates.filter((c) => isOpen(c.state) || isSoon(c.state));

  const timed = (c: Candidate): Proposal => ({ state: c.state, place: c.place, because: isSoon(c.state) ? "EVENT_SOON" : "EVENT_OPEN" });
  const plain = (c: Candidate, because: "SAME_PLACE" | "NEAREST_META"): Proposal => ({ state: c.state, place: c.place, because });

  /** Meilleure proposition de chaque autre lieu, dans l'ordre : événement qui va ouvrir, puis méta le plus avancé. */
  function elsewhere(here: string | undefined): Proposal[] {
    const opening = events.filter((c) => c.place !== here && isSoon(c.state)).sort(byOpening).map(timed);
    const places = [...Map.groupBy(doable.filter((c) => c.place !== here), (c) => c.place).values()]
      .sort(byPlace)
      .map((group) => plain(group[0]!, "NEAREST_META"));
    const seen = new Set<string>();
    return [...opening, ...places].filter((p) => !seen.has(p.place) && seen.add(p.place));
  }

  const eventHere = events.filter((c) => c.place === context.place).sort(byClosing)[0];
  const actionHere = doable.find((c) => c.place === context.place);
  const others = elsewhere(context.place);
  const next = eventHere ? timed(eventHere) : actionHere ? plain(actionHere, "SAME_PLACE") : (others[0] ?? null);
  return {
    next,
    nearby: next ? doable.filter((c) => c.place === next.place && c.state !== next.state).map((c) => c.state) : [],
    alternatives: others.filter((p) => p.place !== next?.place).slice(0, 2),
    upcoming: upcomingOf(actions.filter((s) => !refused.has(s.action)), now),
  };
}

const proposable = (s: ActionState): boolean => s.class === "READY" || s.class === "UNCERTAIN";

/** Seule l'heure manque : rien d'autre ne bloque et rien n'est inconnu. */
function waitsFor(s: ActionState, codes: Reason["code"][]): boolean {
  const harmless: Reason["code"][] = ["EVENT_VARIABLE", "LIMIT_UNKNOWN"];
  return s.reasons.some((r) => codes.includes(r.code)) && s.reasons.every((r) => codes.includes(r.code) || harmless.includes(r.code));
}

function upcomingOf(actions: readonly ActionState[], now: number): Upcoming | null {
  const found = actions
    .filter((s) => waitsFor(s, ["EVENT_CLOSED", "LIMIT_REACHED"]))
    .flatMap((s): Upcoming[] => {
      const times = s.reasons.flatMap((r) => (r.code === "EVENT_CLOSED" || r.code === "LIMIT_REACHED" ? [r.until] : []));
      const known = times.filter((t) => t !== null);
      return known.length === times.length ? [{ action: s.action, from: Math.max(...known) }] : [];
    })
    .filter((u) => u.from > now);
  return found.sort((a, b) => a.from - b.from || compare(a.action, b.action))[0] ?? null;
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

function describe(pack: Pack, objectives: ObjectiveStates, parents: Map<string, string[]>, demand: Map<string, number>, state: ActionState): Candidate {
  const action = get(pack.actions, state.action, "action");
  const location = action.location ?? (action.event === undefined ? undefined : pack.events[action.event]?.location);
  const metas = state.gains.flatMap((g) => parents.get(g.objective) ?? [g.objective]);
  const missing = (id: string): number => {
    const o = objectives.get(id);
    return !o || o.current === null ? Infinity : o.target - o.current;
  };
  const freed = [...(action.unlocks ?? []).map((u) => `unlock:${u.unlock}`), ...state.gains.map((g) => `objective:${g.objective}`)];
  return {
    state,
    place: location === undefined ? `objective:${metas[0] ?? state.action}` : `map:${get(pack.locations, location, "lieu").map}`,
    left: Math.min(...metas.map(missing)),
    completes: state.gains.filter((g) => g.remaining !== null && g.remaining >= missing(g.objective)).length,
    frees: [...new Set(freed)].reduce((sum, key) => sum + (demand.get(key) ?? 0), 0),
    located: location !== undefined,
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

/** Critère 4, puis 5. */
const inPlace = ordered<Candidate>(
  by((c) => (c.state.class === "READY" ? 0 : 1)),
  by((c) => -c.completes),
  by((c) => -c.frees),
  by((c) => (c.located ? 0 : 1)),
  byId,
);
const byOpening = ordered<Candidate>(by((c) => c.state.window?.from ?? Infinity), inPlace);
const byClosing = ordered<Candidate>(by((c) => c.state.window?.until ?? Infinity), inPlace);
const byPlace = ordered<Candidate[]>(
  by((g) => Math.min(...g.map((c) => c.left))),
  by((g) => -g.length),
  (a, b) => compare(a[0]!.place, b[0]!.place),
);
