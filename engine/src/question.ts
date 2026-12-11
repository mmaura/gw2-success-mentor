/** Question à poser au joueur (docs/ENGINE.md §4 et §8). */
import type { ActionState } from "./actions.ts";
import type { Context, Facts } from "./facts.ts";
import type { ObjectiveStates } from "./objectives.ts";
import { get, type Pack } from "./pack.ts";

export type Question =
  /** Possédez-vous cet accès ? `frees` : actions dont c'est la seule inconnue. */
  | { id: string; kind: "ACCESS"; unlock: string; frees: number }
  /** Lesquels de ces accès du même groupe possédez-vous ? Une réponse par accès. */
  | { id: string; kind: "ACCESS_GROUP"; group: string; unlocks: string[]; frees: number }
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
    const declared = facts.executions.some((x) => x.action === action && x.state === "COMPLETED" && !x.observed && x.at <= reading.at);
    if (!declared || postponed.has(id)) continue;
    const idle = get(pack.actions, action, "action").contributes.every(({ objective }) => objectives.get(objective)?.current === 0);
    if (idle) return { id, kind: "NOT_CONFIRMED", action };
  }
  return null;
}

/**
 * Réunit les accès d'un même groupe en une question, cherche l'ensemble de questions
 * qui libère le plus d'actions par question, puis pose celle dont dépendent le plus d'actions.
 */
function access(pack: Pack, context: Context, actions: readonly ActionState[], postponed: Set<string>): Question | null {
  const idOf = (unlock: string): string => {
    const { group } = get(pack.unlocks, unlock, "accès");
    return group === undefined ? `unlock:${unlock}` : `group:${group}`;
  };
  const personal = (unlock: string): boolean => get(pack.unlocks, unlock, "accès").scope === "CHARACTER";
  const askable = (unlock: string): boolean =>
    !postponed.has(idOf(unlock)) && !postponed.has(`unlock:${unlock}`) && !(postponed.has("character") && context.character === undefined && personal(unlock));

  // Une réponse ne débloque pas une action arrêtée par autre chose.
  const needs = actions
    .filter((s) => !s.reasons.some((r) => r.code === "ACCESS_MISSING" || r.code === "OBJECTIVE_REQUIRED" || r.code === "OBJECTIVE_UNKNOWN"))
    .map((s) => s.reasons.flatMap((r) => (r.code === "ACCESS_UNKNOWN" ? [r.unlock] : [])))
    .filter((unlocks) => unlocks.length > 0 && unlocks.every(askable));
  const sets = needs.map((unlocks) => [...new Set(unlocks.map(idOf))].sort());

  let best: { set: string[]; yield: number } | undefined;
  for (const set of new Map(sets.map((s) => [s.join(), s])).values()) {
    const freed = sets.filter((s) => s.every((u) => set.includes(u))).length / set.length;
    if (!best || freed > best.yield || (freed === best.yield && set.join() < best.set.join())) best = { set, yield: freed };
  }
  if (!best) return null;
  const uses = (id: string): number => sets.filter((s) => s.includes(id)).length;
  const id = [...best.set].sort((a, b) => uses(b) - uses(a) || (a < b ? -1 : 1))[0]!;
  const unlocks = [...new Set(needs.flat().filter((u) => idOf(u) === id))].sort();
  if (context.character === undefined && unlocks.some(personal)) return { id: "character", kind: "CHARACTER" };

  const frees = sets.filter((s) => s.length === 1 && s[0] === id).length;
  const group = pack.unlocks[unlocks[0]!]?.group;
  return group === undefined || unlocks.length === 1
    ? { id: `unlock:${unlocks[0]!}`, kind: "ACCESS", unlock: unlocks[0]!, frees }
    : { id, kind: "ACCESS_GROUP", group, unlocks, frees };
}
