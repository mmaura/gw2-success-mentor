/** Actions utiles et leur classe (docs/ENGINE.md §2 et §3). */
import type { Accesses } from "./accesses.ts";
import type { Context, Facts } from "./facts.ts";
import { all, any, type Truth } from "./logic.ts";
import { truthOf, type ObjectiveStates } from "./objectives.ts";
import { get, leaves, PackError, type Action, type Condition, type Pack } from "./pack.ts";
import { festivalAt, offered, periodicRoots, periodOf } from "./periodic.ts";
import { periodAt, windowAt, type Window } from "./schedule.ts";

export type Class = "READY" | "UNCERTAIN" | "TO_CONFIRM" | "BLOCKED";

export type Reason =
  | { code: "ACCESS_UNKNOWN" | "ACCESS_MISSING" | "ACCESS_DEDUCED"; unlock: string }
  | { code: "OBJECTIVE_REQUIRED" | "OBJECTIVE_UNKNOWN"; objective: string }
  | { code: "EVENT_CLOSED" | "LIMIT_REACHED" | "NOT_OFFERED" | "FESTIVAL_CLOSED"; until: number | null }
  | { code: "EVENT_VARIABLE" | "SCHEDULE_PROBABLE"; event: string }
  | { code: "NO_GUIDE" | "LIMIT_UNKNOWN" | "AWAITING_CONFIRMATION" | "OFFER_UNKNOWN" | "FESTIVAL_UNKNOWN" };

export interface Gain {
  objective: string;
  /** Quantité restante ; `null` si la progression est inconnue. */
  remaining: number | null;
  /** Éléments précis encore à obtenir par cette action (D50). */
  elements?: number[];
}

export interface ActionState {
  action: string;
  class: Class;
  /** Tout ce qui empêche l'action d'être `READY`, du plus bloquant au moins bloquant. */
  reasons: Reason[];
  /** À signaler si l'action est proposée. */
  reserves: Reason[];
  gains: Gain[];
  /** Accès manquants que cette action ouvre. */
  opens: string[];
  /** Favoris que cette action fait avancer, directement ou comme prérequis. */
  favorites: string[];
  /** Objectifs qu'elle fait avancer « en passant » : hors de tout favori (D87). Sans favori, tous ceux qu'elle fait avancer. */
  passing: string[];
  /** Fenêtre d'événement en cours ou prochaine. */
  window?: Window;
}

interface World {
  pack: Pack;
  facts: Facts;
  context: Context;
  states: ObjectiveStates;
  accesses: Accesses;
}

export function actionStates(world: World): ActionState[] {
  const { pack, context } = world;
  const index = indexOf(pack);
  const favorites = [...new Set(context.favorites ?? [])].map((id) => ({ id, needs: needs(world, index, [id]) }));
  const roots = [...context.active, ...(context.favorites ?? []), ...periodicRoots(pack, world.facts, context, world.states)];
  const { objectives, unlocks } = needs(world, index, roots);
  return Object.entries(pack.actions)
    .map(([id, action]) => ({ id, action, gains: gainsOf(world, action, objectives), opens: opened(action).filter((u) => unlocks.has(u)) }))
    .filter(({ gains, opens }) => gains.length > 0 || opens.length > 0)
    .map(({ id, action, gains, opens }) => ({
      action: id, ...classify(world, id, action), gains, opens,
      favorites: favorites.filter((f) => gains.some((g) => f.needs.objectives.has(g.objective)) || opens.some((u) => f.needs.unlocks.has(u))).map((f) => f.id),
      passing: [...new Set(gains.map((g) => g.objective).filter((o) => !favorites.some((f) => f.needs.objectives.has(o))))],
    }))
    .sort((a, b) => (a.action < b.action ? -1 : 1));
}

/** Actions par objectif servi et par accès ouvert. */
interface Index {
  serving: Map<string, string[]>;
  opening: Map<string, string[]>;
}

function indexOf(pack: Pack): Index {
  const index: Index = { serving: new Map(), opening: new Map() };
  const add = (map: Map<string, string[]>, key: string, id: string): void => void (map.get(key)?.push(id) ?? map.set(key, [id]));
  for (const [id, action] of Object.entries(pack.actions)) {
    for (const objective of new Set(action.contributes.map((c) => c.objective))) add(index.serving, objective, id);
    for (const unlock of opened(action)) add(index.opening, unlock, id);
  }
  return index;
}

const opened = (action: Action): string[] => [...new Set((action.unlocks ?? []).map((u) => u.unlock))];

/** Objectifs à atteindre et accès à ouvrir, dépendances comprises. */
function needs(world: World, index: Index, roots: readonly string[]): { objectives: Set<string>; unlocks: Set<string> } {
  const { pack, states, accesses } = world;
  const objectives = new Set<string>();
  const unlocks = new Set<string>();
  const handled = new Set<string>();
  const queue: string[] = [];

  function demand(id: string): void {
    const objective = get(pack.objectives, id, "objectif");
    if (objectives.has(id) || states.get(id)?.status === "ACHIEVED") return;
    objectives.add(id);
    queue.push(...(index.serving.get(id) ?? []));
    objective.members?.forEach(demand);
  }
  roots.forEach(demand);

  for (let id = queue.pop(); id !== undefined; id = queue.pop()) {
    const action = get(pack.actions, id, "action");
    if (handled.has(id)) continue;
    if (gainsOf(world, action, objectives).length === 0 && !opened(action).some((u) => unlocks.has(u))) continue;
    handled.add(id);
    for (const leaf of leaves(action.conditions)) {
      const [kind, key] = split(leaf);
      if (kind === "objective") demand(key);
      // Un accès inconnu appelle une question ; seul un accès absent appelle une action.
      else if (accesses.get(key)?.truth === "FALSE" && !unlocks.has(key)) {
        unlocks.add(key);
        queue.push(...(index.opening.get(key) ?? []));
      }
    }
  }
  return { objectives, unlocks };
}

/** Ce que l'action apporte encore. */
function gainsOf({ facts, states }: World, action: Action, needed: ReadonlySet<string>): Gain[] {
  const out = new Map<string, Gain>();
  for (const { objective, element } of action.contributes) {
    const state = states.get(objective);
    if (!state || !needed.has(objective)) continue;
    if (element && facts.reading?.progress[objective]?.elements?.includes(element.index)) continue; // D50
    if (element) {
      const elements = [...(out.get(objective)?.elements ?? []), element.index];
      out.set(objective, { objective, remaining: elements.length, elements });
    } else {
      out.set(objective, { objective, remaining: state.current === null ? null : Math.max(0, state.target - state.current) });
    }
  }
  return [...out.values()];
}

function classify(world: World, id: string, action: Action): Pick<ActionState, "class" | "reasons" | "reserves" | "window"> {
  const access = condition(world, action.conditions);
  const blocked: Reason[] = access.truth === "FALSE" ? access.reasons : [];
  const unknown: Reason[] = access.truth === "UNKNOWN" ? access.reasons : [];
  const uncertain: Reason[] = [];
  const reserves: Reason[] = access.truth === "TRUE" ? access.reasons : [];

  if (action.guide === false) uncertain.push({ code: "NO_GUIDE" });
  const event = happening(world, action);
  blocked.push(...event.blocked);
  uncertain.push(...event.uncertain);
  reserves.push(...event.reserves);

  const offer = offerOf(world, action);
  if (offer) (offer.code === "NOT_OFFERED" || offer.code === "FESTIVAL_CLOSED" ? blocked : uncertain).push(offer);

  const limit = limitOf(world, id, action);
  if (limit) (limit.code === "LIMIT_REACHED" ? blocked : uncertain).push(limit);
  if (awaiting(world, id)) blocked.push({ code: "AWAITING_CONFIRMATION" });

  // Toutes les raisons restent visibles : un événement fermé ne doit pas masquer un accès inconnu.
  const reasons = [...blocked, ...unknown, ...uncertain];
  const kind: Class = blocked.length > 0 ? "BLOCKED" : unknown.length > 0 ? "TO_CONFIRM" : uncertain.length > 0 ? "UNCERTAIN" : "READY";
  return { class: kind, reasons, reserves, ...(event.window ? { window: event.window } : {}) };
}

/** Valeur d'une condition et feuilles qui l'expliquent. Vraie : seulement les accès déduits. */
function condition(world: World, c: Condition): { truth: Truth; reasons: Reason[] } {
  if (typeof c === "string") return leaf(world, c);
  const children = ("all" in c ? c.all : c.any).map((x) => condition(world, x));
  const truth = ("all" in c ? all : any)(children.map((x) => x.truth));
  const telling = children.filter((x) => x.truth === truth);
  // Une alternative sûre suffit : les déductions des autres n'ont pas à être signalées.
  if ("any" in c && telling.some((x) => x.reasons.length === 0)) return { truth, reasons: [] };
  return { truth, reasons: telling.flatMap((x) => x.reasons) };
}

function leaf({ pack, states, accesses }: World, text: string): { truth: Truth; reasons: Reason[] } {
  const [kind, key] = split(text);
  if (kind === "objective") {
    const state = states.get(key);
    if (!state) throw new PackError(`objectif inconnu : ${key}`);
    const truth = truthOf(state);
    const code = truth === "FALSE" ? "OBJECTIVE_REQUIRED" : "OBJECTIVE_UNKNOWN";
    return { truth, reasons: truth === "TRUE" ? [] : [{ code, objective: key }] };
  }
  get(pack.unlocks, key, "accès");
  const { truth, deduced } = accesses.get(key) ?? { truth: "UNKNOWN" as const, deduced: false };
  if (truth === "TRUE") return { truth, reasons: deduced ? [{ code: "ACCESS_DEDUCED", unlock: key }] : [] };
  return { truth, reasons: [{ code: truth === "FALSE" ? "ACCESS_MISSING" : "ACCESS_UNKNOWN", unlock: key }] };
}

function split(text: string): ["unlock" | "objective", string] {
  const at = text.indexOf(":");
  const kind = text.slice(0, at);
  if (kind !== "unlock" && kind !== "objective") throw new PackError(`condition inconnue : ${text}`);
  return [kind, text.slice(at + 1)];
}

function happening({ pack, context }: World, action: Action): { blocked: Reason[]; uncertain: Reason[]; reserves: Reason[]; window?: Window } {
  const none = { blocked: [], uncertain: [], reserves: [] };
  if (action.event === undefined) return none;
  const event = get(pack.events, action.event, "événement");
  if (!event.cycle) return { ...none, uncertain: [{ code: "EVENT_VARIABLE", event: action.event }] };
  const window = windowAt(event.cycle, context.now);
  const reserves: Reason[] = event.confidence === "VERIFIED" ? [] : [{ code: "SCHEDULE_PROBABLE", event: action.event }];
  if (!window) return { ...none, blocked: [{ code: "EVENT_CLOSED", until: null }], reserves };
  const blocked: Reason[] = window.from > context.now ? [{ code: "EVENT_CLOSED", until: window.from }] : [];
  return { ...none, blocked, reserves, window };
}

/** Festival fermé ou d'ouverture inconnue (D83) ; objectif périodique hors du programme de la période (D81), ou programme inconnu. */
function offerOf({ pack, facts, context }: World, action: Action): Reason | undefined {
  for (const { objective } of action.contributes) {
    const festival = get(pack.objectives, objective, "objectif").festival;
    const open = festival === undefined ? undefined : festivalAt(pack, festival, context.now);
    if (open?.truth === "FALSE") return { code: "FESTIVAL_CLOSED", until: open.from ?? null };
    if (open?.truth === "UNKNOWN") return { code: "FESTIVAL_UNKNOWN" };
    const truth = offered(pack, facts, objective, context.now);
    if (truth === "FALSE") return { code: "NOT_OFFERED", until: periodOf(get(pack.objectives, objective, "objectif"), context.now)?.until ?? null };
    if (truth === "UNKNOWN") return { code: "OFFER_UNKNOWN" };
  }
  return undefined;
}

/** Sans réalisation connue, une limite reste inconnue (R15) : le joueur a pu jouer sans le déclarer. */
function limitOf({ facts, context }: World, id: string, { repeat }: Action): Reason | undefined {
  if (repeat.limit === "UNLIMITED") return undefined;
  const period = repeat.limit === "LIMITED" ? periodAt(repeat.period, repeat.reset, context.now) : { from: -Infinity, until: null };
  const done = facts.executions.filter(
    (x) => x.action === id && x.state === "COMPLETED" && !x.observed && x.at >= period.from && x.at <= context.now && (repeat.scope !== "CHARACTER" || x.character === context.character),
  ).length;
  return done >= (repeat.count ?? 1) ? { code: "LIMIT_REACHED", until: period.until } : { code: "LIMIT_UNKNOWN" };
}

/** Déclarée terminée depuis la dernière lecture : attendre que l'API confirme (docs/ENGINE.md §8). */
function awaiting({ facts }: World, id: string): boolean {
  const read = facts.reading?.at ?? -Infinity;
  return facts.executions.some((x) => x.action === id && x.state === "COMPLETED" && !x.observed && x.at > read);
}
