/** Moteur de planification (docs/ENGINE.md). Fonction pure : mêmes entrées, même résultat (I5). */
import { accesses, type Accesses } from "./accesses.ts";
import { actionStates, type ActionState } from "./actions.ts";
import type { Context, Facts } from "./facts.ts";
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

export type * from "./facts.ts";
export type { Access, Accesses } from "./accesses.ts";
export type { ActionState, Class, Gain, Reason } from "./actions.ts";
export type { ObjectiveState, ObjectiveStates } from "./objectives.ts";
export { asPack, PackError, type Pack } from "./pack.ts";
