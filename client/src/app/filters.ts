/**
 * Filtres sous les modes : famille de chaque action (méta-événement, world boss, convergence, fractale, événement, étape
 * d'histoire, autre). Une famille décochée est écartée du choix comme un refus sans fin ; les créneaux « en cours » de « Dans
 * l'heure » sont cachés sauf demande.
 */
import type { Refusal } from "../../../engine/src/index.ts";
import type { Content } from "./content.ts";

export const FAMILIES = ["META_EVENT", "WORLD_BOSS", "CONVERGENCE", "FRACTAL", "EVENT", "STORY", "OTHER"] as const;
export type Family = (typeof FAMILIES)[number];

const KINDS: readonly string[] = ["META_EVENT", "WORLD_BOSS", "CONVERGENCE", "FRACTAL"];
const kindOf = (kind: string | undefined): Family | undefined => (kind !== undefined && KINDS.includes(kind) ? (kind as Family) : undefined);

/** Activité qui inclut chaque action du catalogue (D96), par contenu. */
const owners = new WeakMap<Content, Map<string, string>>();
function ownerOf(content: Content, action: string): string | undefined {
  let index = owners.get(content);
  if (!index) {
    index = new Map(Object.entries(content.activities ?? {}).flatMap(([id, a]) => (a.actions ?? []).map((x): [string, string] => [x, id])));
    owners.set(content, index);
  }
  return index.get(action);
}

/** Famille d'une action, ou d'un événement à horaire (même identifiant que son activité). */
export function familyOf(content: Content, id: string): Family {
  const activity = content.activities?.[id] ?? content.activities?.[ownerOf(content, id) ?? ""];
  if (activity) return kindOf(activity.kind) ?? "OTHER";
  const action = content.pack.actions[id];
  const event = action?.event ?? (action ? undefined : content.pack.events[id] ? id : undefined);
  if (event !== undefined) return kindOf(content.activities?.[event]?.kind) ?? "EVENT";
  return content.actions[id]?.quest !== undefined ? "STORY" : "OTHER";
}

/** Actions des familles décochées, écartées du choix sans fin (`Context.refusals`). */
export function hiddenRefusals(content: Content, hidden: readonly string[] = []): Refusal[] {
  if (hidden.length === 0) return [];
  const off = new Set(hidden);
  return Object.keys(content.pack.actions).filter((id) => off.has(familyOf(content, id))).map((action) => ({ action, until: null }));
}
