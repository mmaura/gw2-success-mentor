/** Journal : ce qui a changé entre deux lectures du compte. Fonctions pures ; reste dans le navigateur. */
import type { Reading, Row } from "../api/gw2.ts";

export type Change =
  | { kind: "PROGRESS"; api: number; from: number | null; to: number | null; done: boolean; elements: number[] }
  | { kind: "MASTERY"; id: number; level: number }
  | { kind: "STEPS"; character: string; quests: number[] };

export interface Entry {
  /** Lecture qui a constaté les changements, et lecture précédente : ils ont eu lieu entre les deux. */
  at: number;
  since: number;
  changes: Change[];
}

/** Lectures conservées ; les plus anciennes sont oubliées. */
export const KEPT = 200;

export function changesOf(before: Reading, after: Reading): Change[] {
  const rows = new Map(before.achievements.map((r) => [r.id, r]));
  const levels = new Map(before.masteries.map((m) => [m.id, m.level]));
  return [
    ...after.achievements.flatMap((r) => progress(rows.get(r.id), r)),
    ...after.masteries.flatMap(({ id, level }): Change[] => (levels.get(id) === level ? [] : [{ kind: "MASTERY", id, level }])),
    // Un personnage lu pour la première fois n'a pas changé.
    ...Object.entries(after.quests).flatMap(([character, quests]): Change[] => {
      const known = before.quests[character];
      const added = known ? quests.filter((q) => !known.includes(q)) : [];
      return added.length > 0 ? [{ kind: "STEPS", character, quests: added }] : [];
    }),
  ];
}

function progress(before: Row | undefined, after: Row): Change[] {
  const had = new Set(before?.bits ?? []);
  const elements = (after.bits ?? []).filter((x) => !had.has(x));
  const from = before?.current ?? null, to = after.current ?? null;
  const was = before?.done ?? false, is = after.done ?? false;
  return from === to && was === is && elements.length === 0 ? [] : [{ kind: "PROGRESS", api: after.id, from, to, done: is && !was, elements }];
}

/** Première lecture : rien à comparer. Autre compte : le journal du précédent est oublié. */
export function record(journal: Entry[], before: Reading | undefined, after: Reading): Entry[] {
  if (!before) return journal;
  if (before.account !== after.account) return [];
  const changes = changesOf(before, after);
  return changes.length === 0 ? journal : [{ at: after.at, since: before.at, changes }, ...journal].slice(0, KEPT);
}
