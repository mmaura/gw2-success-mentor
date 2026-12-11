/** État des objectifs : recalculé à chaque fois (D65), R10. */
import type { Facts } from "./facts.ts";
import { all, any, atLeast, type Truth } from "./logic.ts";
import { get, PackError, type Objective, type Pack } from "./pack.ts";

export interface ObjectiveState {
  status: "ACHIEVED" | "INCOMPLETE" | "UNKNOWN";
  knowledge: "KNOWN" | "UNKNOWN" | "CONFLICTING";
  /** Progression connue, sinon `null` : inconnu n'est pas zéro (R15). */
  current: number | null;
  target: number;
}

export type ObjectiveStates = ReadonlyMap<string, ObjectiveState>;

const STATUS = { TRUE: "ACHIEVED", FALSE: "INCOMPLETE", UNKNOWN: "UNKNOWN" } as const;
const TRUTH = { ACHIEVED: "TRUE", INCOMPLETE: "FALSE", UNKNOWN: "UNKNOWN" } as const;

export const truthOf = (s: ObjectiveState): Truth => TRUTH[s.status];

export function objectiveStates(pack: Pack, facts: Facts): ObjectiveStates {
  const out = new Map<string, ObjectiveState>();
  const open = new Set<string>();

  function visit(id: string): ObjectiveState {
    const known = out.get(id);
    if (known) return known;
    if (open.has(id)) throw new PackError(`cycle d'objectifs : ${[...open, id].join(" → ")}`);
    open.add(id);
    const objective = get(pack.objectives, id, "objectif");
    const state = evaluate(pack, id, objective, facts, objective.members?.map(visit));
    open.delete(id);
    out.set(id, state);
    return state;
  }
  for (const id of Object.keys(pack.objectives)) visit(id);
  return out;
}

function evaluate(pack: Pack, id: string, o: Objective, facts: Facts, members: ObjectiveState[] | undefined): ObjectiveState {
  const target = o.tiers.at(-1);
  if (target === undefined) throw new PackError(`objectif sans palier : ${id}`);
  const current = currentOf(pack, id, o, facts);
  const direct: Truth = facts.reading?.progress[id]?.done ? "TRUE" : current === null ? "UNKNOWN" : current >= target ? "TRUE" : "FALSE";
  if (!members) return state(direct, current, target);

  const composed = atLeast(target, members.map(truthOf));
  const conflict = members.some((m) => m.knowledge === "CONFLICTING");
  const count = current ?? (members.some((m) => m.status === "UNKNOWN") ? null : members.filter((m) => m.status === "ACHIEVED").length);
  switch (o.completion) {
    case "ALL":
      return state(all([direct, composed]), count, target);
    case "ANY":
      return state(any([direct, composed]), count, target);
    case "EQUIVALENT":
      if (direct !== "UNKNOWN" && composed !== "UNKNOWN" && direct !== composed) return conflicting(count, target);
      // Un membre contradictoire ne contamine que ce que la lecture directe ne tranche pas.
      if (direct === "UNKNOWN" && composed === "UNKNOWN" && conflict) return conflicting(count, target);
      return state(direct === "UNKNOWN" ? composed : direct, count, target);
    default:
      throw new PackError(`objectif composé sans règle d'achèvement : ${id}`);
  }
}

function currentOf(pack: Pack, id: string, o: Objective, facts: Facts): number | null {
  const rule = get(pack.validations, o.validation, "règle de validation");
  if (!facts.reading) return null;
  const progress = facts.reading.progress[id];
  if (progress) return progress.current;
  return rule.absent === "NOT_STARTED" ? 0 : null;
}

const state = (truth: Truth, current: number | null, target: number): ObjectiveState => ({
  status: STATUS[truth],
  knowledge: truth === "UNKNOWN" ? "UNKNOWN" : "KNOWN",
  current,
  target,
});

const conflicting = (current: number | null, target: number): ObjectiveState => ({ status: "UNKNOWN", knowledge: "CONFLICTING", current, target });
