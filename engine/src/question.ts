/** Question à poser au joueur (docs/ENGINE.md §4 et §8). */
import type { ActionState } from "./actions.ts";
import type { Context, Facts } from "./facts.ts";
import type { ObjectiveStates } from "./objectives.ts";
import { get, type Pack } from "./pack.ts";

export type Question =
  /** Possédez-vous cet accès ? `frees` : actions dont c'est la seule inconnue. */
  | { id: string; kind: "ACCESS"; unlock: string; frees: number }
  /** Avec quel personnage jouez-vous ? */
  | { id: "character"; kind: "CHARACTER" }
  /** Déclarée terminée, mais l'API ne montre aucun progrès : à refaire ? */
  | { id: string; kind: "NOT_CONFIRMED"; action: string };

export function questionFor(pack: Pack, facts: Facts, context: Context, objectives: ObjectiveStates, actions: readonly ActionState[]): Question | null {
  const postponed = new Set(context.postponed ?? []);
  return notConfirmed(pack, facts, objectives, actions, postponed) ?? access(pack, context, actions, postponed);
}

function notConfirmed(pack: Pack, facts: Facts, objectives: ObjectiveStates, actions: readonly ActionState[], postponed: Set<string>): Question | null {
  const { reading } = facts;
  if (!reading) return null;
  for (const { action } of actions) {
    const id = `confirm:${action}`;
    const declared = facts.executions.some((x) => x.action === action && x.state === "COMPLETED" && x.at <= reading.at);
    if (!declared || postponed.has(id)) continue;
    const idle = get(pack.actions, action, "action").contributes.every(({ objective }) => objectives.get(objective)?.current === 0);
    if (idle) return { id, kind: "NOT_CONFIRMED", action };
  }
  return null;
}

/**
 * Cherche le groupe d'accès inconnus qui libère le plus d'actions par question,
 * puis demande celui du groupe dont dépendent le plus d'actions.
 */
function access(pack: Pack, context: Context, actions: readonly ActionState[], postponed: Set<string>): Question | null {
  const askable = (unlock: string): boolean => !postponed.has(`unlock:${unlock}`) && !(postponed.has("character") && context.character === undefined && personal(unlock));
  const personal = (unlock: string): boolean => get(pack.unlocks, unlock, "accès").scope === "CHARACTER";

  // Une réponse ne débloque pas une action arrêtée par autre chose.
  const sets = actions
    .filter((s) => !s.reasons.some((r) => r.code === "ACCESS_MISSING" || r.code === "OBJECTIVE_REQUIRED" || r.code === "OBJECTIVE_UNKNOWN"))
    .map((s) => [...new Set(s.reasons.flatMap((r) => (r.code === "ACCESS_UNKNOWN" ? [r.unlock] : [])))].sort())
    .filter((set) => set.length > 0 && set.every(askable));

  let best: { set: string[]; yield: number } | undefined;
  for (const set of new Map(sets.map((s) => [s.join(), s])).values()) {
    const freed = sets.filter((s) => s.every((u) => set.includes(u))).length / set.length;
    if (!best || freed > best.yield || (freed === best.yield && set.join() < best.set.join())) best = { set, yield: freed };
  }
  if (!best) return null;
  const uses = (unlock: string): number => sets.filter((s) => s.includes(unlock)).length;
  const unlock = [...best.set].sort((a, b) => uses(b) - uses(a) || (a < b ? -1 : 1))[0]!;
  if (personal(unlock) && context.character === undefined) return { id: "character", kind: "CHARACTER" };
  return { id: `unlock:${unlock}`, kind: "ACCESS", unlock, frees: sets.filter((s) => s.length === 1 && s[0] === unlock).length };
}
