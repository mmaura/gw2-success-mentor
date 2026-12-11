/** Moteur de planification (docs/ENGINE.md). Fonction pure : mêmes entrées, même résultat (I5). */
import { accesses, type Accesses } from "./accesses.ts";
import { actionStates, type ActionState } from "./actions.ts";
import type { Context, Facts } from "./facts.ts";
import { choose, type Choice } from "./choice.ts";
import { questionFor, type Question } from "./question.ts";
import { objectiveStates, type ObjectiveStates } from "./objectives.ts";
import type { Pack } from "./pack.ts";

export interface Situation {
  objectives: ObjectiveStates;
  accesses: Accesses;
  /** Actions utiles aux objectifs actifs, par identifiant. */
  actions: ActionState[];
}

export function situation(pack: Pack, facts: Facts, context: Context): Situation {
  const states = objectiveStates(pack, facts);
  const known = accesses(pack, facts, states, context.character);
  return { objectives: states, accesses: known, actions: actionStates({ pack, facts, context, states, accesses: known }) };
}

export interface Recommendation extends Choice {
  situation: Situation;
  /** Une question au plus. */
  question: Question | null;
}

export function recommend(pack: Pack, facts: Facts, context: Context): Recommendation {
  const current = situation(pack, facts, context);
  return {
    situation: current,
    ...choose(pack, context, current.objectives, current.actions),
    question: questionFor(pack, facts, context, current.objectives, current.actions),
  };
}

export type * from "./facts.ts";
export type { Access, Accesses } from "./accesses.ts";
export type { ActionState, Class, Gain, Reason } from "./actions.ts";
export type { Choice, Proposal, Upcoming } from "./choice.ts";
export type { Question } from "./question.ts";
export type { ObjectiveState, ObjectiveStates } from "./objectives.ts";
export { asPack, PackError, type Pack } from "./pack.ts";
