/** Accès acquis : faits du joueur, puis déductions (D64). */
import type { Facts } from "./facts.ts";
import type { Truth } from "./logic.ts";
import type { ObjectiveStates } from "./objectives.ts";
import { required, type Pack } from "./pack.ts";

export interface Access {
  truth: Truth;
  /** Vrai si l'accès est déduit : à signaler, corrigeable par le joueur. */
  deduced: boolean;
}

export type Accesses = ReadonlyMap<string, Access>;

export function accesses(pack: Pack, facts: Facts, states: ObjectiveStates, character: string | undefined): Accesses {
  const deduced = new Set([...fromProgress(pack, facts, states), ...fromExecutions(pack, facts, character)]);
  return new Map(
    Object.entries(pack.unlocks).map(([id, { scope }]): [string, Access] => {
      const said = declared(facts, id, scope === "CHARACTER", character);
      if (said !== undefined) return [id, { truth: said, deduced: false }];
      return [id, deduced.has(id) ? { truth: "TRUE", deduced: true } : { truth: "UNKNOWN", deduced: false }];
    }),
  );
}

/** Dernier fait connu ; deux faits opposés de même date restent indéterminés (R16). */
function declared(facts: Facts, unlock: string, personal: boolean, character: string | undefined): Truth | undefined {
  if (personal && character === undefined) return undefined;
  const found = facts.accesses.filter((f) => f.unlock === unlock && (!personal || f.character === character));
  const last = Math.max(...found.map((f) => f.at));
  const values = new Set(found.filter((f) => f.at === last).map((f) => f.value));
  if (values.size === 0) return undefined;
  if (values.size === 2) return "UNKNOWN";
  return values.has(true) ? "TRUE" : "FALSE";
}

/** Un objectif a progressé et toutes ses actions exigent un accès de compte : cet accès est acquis. */
function fromProgress(pack: Pack, facts: Facts, states: ObjectiveStates): string[] {
  const needs = new Map<string, Set<string>>();
  for (const action of Object.values(pack.actions)) {
    const mine = required(action.conditions);
    for (const { objective } of action.contributes) {
      const before = needs.get(objective);
      needs.set(objective, before ? new Set([...before].filter((x) => mine.has(x))) : mine);
    }
  }
  return [...needs].flatMap(([objective, conditions]) => {
    const progressed = states.get(objective)?.status === "ACHIEVED" || (states.get(objective)?.current ?? 0) > 0 || (facts.reading?.progress[objective]?.elements?.length ?? 0) > 0;
    if (!progressed) return [];
    return [...conditions].flatMap((c) => {
      const id = c.startsWith("unlock:") ? c.slice("unlock:".length) : undefined;
      return id !== undefined && pack.unlocks[id]?.scope === "ACCOUNT" ? [id] : [];
    });
  });
}

/** Une action terminée remplissait ses conditions et ouvre ce qu'elle déclare : déduction (R05). */
function fromExecutions(pack: Pack, facts: Facts, character: string | undefined): string[] {
  return facts.executions
    .filter((x) => x.state === "COMPLETED")
    .flatMap((x) =>
      shown(pack, x.action)
        .filter((id) => pack.unlocks[id]?.scope === "ACCOUNT" || (x.character !== undefined && x.character === character)),
    );
}

function shown(pack: Pack, action: string): string[] {
  const done = pack.actions[action];
  if (!done) return [];
  const needed = [...required(done.conditions)].flatMap((c) => (c.startsWith("unlock:") ? [c.slice("unlock:".length)] : []));
  return [...needed, ...(done.unlocks ?? []).map((u) => u.unlock)];
}
