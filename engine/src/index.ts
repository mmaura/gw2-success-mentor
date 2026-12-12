/** Moteur de planification (docs/ENGINE.md). Fonction pure : mêmes entrées, même résultat (I5). */
import { accesses, type Accesses } from "./accesses.ts";
import { actionStates, type ActionState, type Reason } from "./actions.ts";
import type { Context, Facts } from "./facts.ts";
import { choose, type Choice } from "./choice.ts";
import { questionFor, type Question } from "./question.ts";
import { objectiveStates, type ObjectiveStates } from "./objectives.ts";
import type { Pack } from "./pack.ts";
import { current as currentFacts } from "./periodic.ts";

export interface Situation {
  objectives: ObjectiveStates;
  accesses: Accesses;
  /** Actions utiles aux objectifs actifs, par identifiant. */
  actions: ActionState[];
}

export function situation(pack: Pack, read: Facts, context: Context): Situation {
  const facts = currentFacts(pack, read, context.now);
  const states = objectiveStates(pack, facts);
  const known = accesses(pack, facts, states, context.character);
  return { objectives: states, accesses: known, actions: actionStates({ pack, facts, context, states, accesses: known }) };
}

export interface Recommendation extends Choice {
  situation: Situation;
  /** Une question au plus. */
  question: Question | null;
}

export function recommend(pack: Pack, read: Facts, context: Context): Recommendation {
  const facts = currentFacts(pack, read, context.now);
  const current = situation(pack, facts, context);
  return {
    situation: current,
    ...choose(pack, context, current.objectives, current.actions),
    question: questionFor(pack, facts, context, current.objectives, current.actions),
  };
}

export interface Outlook {
  /** Actions réalisables maintenant. */
  doable: string[];
  /** Actions arrêtées, et par quoi. */
  stopped: { action: string; reasons: Reason[] }[];
}

/** Pour chaque objectif à atteindre : ce qui le fait avancer, ou ce qui l'en empêche. */
export function outlook({ actions }: Situation): Map<string, Outlook> {
  const out = new Map<string, Outlook>();
  for (const { action, class: kind, reasons, gains } of actions) {
    for (const { objective } of gains) {
      const entry = out.get(objective) ?? { doable: [], stopped: [] };
      if (kind === "READY" || kind === "UNCERTAIN") entry.doable.push(action);
      else entry.stopped.push({ action, reasons });
      out.set(objective, entry);
    }
  }
  return out;
}

export type * from "./facts.ts";
export type { Access, Accesses } from "./accesses.ts";
export type { ActionState, Class, Gain, Reason } from "./actions.ts";
export type { Choice, Proposal, Upcoming, Why, WhyNot } from "./choice.ts";
export type { Goal, Worth } from "./goal.ts";
export type { Question } from "./question.ts";
export type { ObjectiveState, ObjectiveStates } from "./objectives.ts";
export { asPack, merge, PackError, required, type Cycle, type Pack } from "./pack.ts";
export { festivalAt, type FestivalState } from "./periodic.ts";
export { farm, type FarmSlot } from "./farm.ts";
export { periodAt, windowAt, type Window } from "./schedule.ts";
