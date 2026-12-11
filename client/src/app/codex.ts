/** Codex : tous les succès, rangés, filtrés et triés. */
import type { ObjectiveStates } from "../../../engine/src/index.ts";
import { t } from "../i18n/i18n.ts";
import type { Content, Reward } from "./content.ts";
import { eventOf, iconOf, iconUrl, name, plain, requirementOf, totalOf } from "./view.ts";

export interface RewardView {
  type: string;
  name: string;
  icon?: string;
}

export interface Entry {
  id: string;
  name: string;
  icon?: string;
  category: string;
  group: string;
  points: number;
  /** Pièces et revente, en cuivre. */
  coins: number;
  rewards: RewardView[];
  /** Textes où chercher, sans accents. */
  find: Record<Scope, string>;
}

export const SCOPES = ["all", "name", "reward"] as const;
export const STATUSES = ["all", "todo", "started", "done", "favorites"] as const;
export const REWARDS = ["any", "Item", "Title", "Mastery", "Coins"] as const;
export const SORTS = ["game", "nearest", "name", "points", "coins"] as const;
export type Scope = (typeof SCOPES)[number];

export interface Filter {
  query: string;
  scope: Scope;
  status: (typeof STATUSES)[number];
  reward: (typeof REWARDS)[number];
  sort: (typeof SORTS)[number];
  /** Un groupe entier ou une catégorie, jamais les deux. */
  group?: string;
  category?: string;
}

/** Une récompense sans nom dans l'API n'est pas montrée. */
function rewardView(content: Content, r: Reward): RewardView[] {
  const title = (table: string): string | undefined => content.texts[`${table}.${r.id}.title`];
  if (r.type === "Item") {
    const found = title("items");
    const icon = content.items[r.id ?? -1]?.icon;
    return found ? [{ type: r.type, name: (r.count ?? 1) > 1 ? t("reward.items", { count: r.count!, name: found }) : found, ...(icon ? { icon: iconUrl(icon) } : {}) }] : [];
  }
  if (r.type === "Title") return title("titles") ? [{ type: r.type, name: t("reward.title", { name: title("titles")! }) }] : [];
  if (r.type === "Mastery") return [{ type: r.type, name: t("reward.mastery") }];
  if (r.type === "Coins") return [{ type: r.type, name: t("reward.coins", { gold: Math.floor((r.count ?? 0) / 10_000), silver: Math.floor((r.count ?? 0) / 100) % 100 }) }];
  return [];
}

/** Succès visibles dans le jeu, dans l'ordre du jeu. */
export function entriesOf(content: Content): Entry[] {
  const events = new Map<string, string>();
  for (const [action, a] of Object.entries(content.pack.actions)) {
    const event = eventOf(content, action);
    if (event) for (const { objective } of a.contributes) events.set(objective, `${events.get(objective) ?? ""} ${event.name} ${event.meta ?? ""}`);
  }
  const elements = new Map<string, string[]>();
  for (const [key, text] of Object.entries(content.texts)) {
    const id = /^elements\.(.+)\.\d+\.title$/.exec(key)?.[1];
    if (id !== undefined) elements.set(id, [...(elements.get(id) ?? []), text]);
  }
  const order = ({ id, category, group }: Entry): [number, number, number] =>
    [group === NONE ? Infinity : content.groups[group]?.order ?? 0, content.categories[category]?.order ?? 0, content.objectives[id]?.rank ?? 0];
  return Object.entries(content.objectives)
    .flatMap(([id, o]): Entry[] => {
      const category = o.category === undefined ? NONE : String(o.category);
      const group = category === NONE ? NONE : content.categories[category]?.group;
      if (group === undefined) return [];
      const title = name(content, `objectives.${id}`);
      const icon = iconOf(content, id);
      const rewards = (o.rewards ?? []).flatMap((r) => rewardView(content, r));
      const reward = plain(rewards.map((r) => r.name).join(" "));
      const all = plain(`${title} ${requirementOf(content, id) ?? ""} ${categoryName(content, category)} ${events.get(id) ?? ""} ${(elements.get(id) ?? []).join(" ")}`);
      return [{ id, name: title, ...(icon ? { icon } : {}), category, group, points: totalOf(content, id, "points"), coins: totalOf(content, id, "coins"), rewards, find: { name: plain(title), reward, all: `${all} ${reward}` } }];
    })
    .map((e) => ({ e, o: order(e) }))
    .sort((a, b) => a.o[0] - b.o[0] || a.o[1] - b.o[1] || Number(a.e.category) - Number(b.e.category) || a.o[2] - b.o[2] || (a.e.id < b.e.id ? -1 : 1))
    .map(({ e }) => e);
}

/** Groupe et catégorie des succès que le jeu ne range nulle part (D80) : en dernier. */
export const NONE = "none";
const categoryName = (content: Content, id: string): string => (id === NONE ? t("codex.uncategorized") : name(content, `categories.${id}`));

const ROUND: Record<string, number> = { started: 0, single: 1, other: 2 };

export function search(entries: Entry[], objectives: ObjectiveStates, favorites: string[], f: Filter): Entry[] {
  const words = plain(f.query).split(" ").filter((w) => w !== "");
  const starred = new Set(favorites);
  const done = (e: Entry): boolean => objectives.get(e.id)?.status === "ACHIEVED";
  const started = (e: Entry): boolean => !done(e) && (objectives.get(e.id)?.current ?? 0) > 0;
  const left = (e: Entry): number => {
    const o = objectives.get(e.id);
    return !o || o.current === null ? Infinity : o.target - o.current;
  };
  const found = entries.filter((e) =>
    (f.group === undefined || e.group === f.group) &&
    (f.category === undefined || e.category === f.category) &&
    (f.reward === "any" || e.rewards.some((r) => r.type === f.reward)) &&
    (f.status === "all" || (f.status === "done" ? done(e) : f.status === "started" ? started(e) : f.status === "todo" ? !done(e) : starred.has(e.id))) &&
    // Un succès terminé n'est pas « presque fini ».
    (f.sort !== "nearest" || !done(e)) &&
    words.every((w) => e.find[f.scope].includes(w)),
  );
  switch (f.sort) {
    case "game": return found;
    case "name": return found.sort((a, b) => a.name.localeCompare(b.name));
    case "points": return found.sort((a, b) => b.points - a.points);
    case "coins": return found.sort((a, b) => b.coins - a.coins);
    case "nearest": {
      const rank = (e: Entry): number => ROUND[started(e) ? "started" : left(e) === 1 ? "single" : "other"]!;
      return found.sort((a, b) => rank(a) - rank(b) || (left(a) === left(b) ? 0 : left(a) - left(b)));
    }
  }
}

export interface Branch {
  id: string;
  name: string;
  done: number;
  total: number;
  categories: { id: string; name: string; icon?: string; done: number; total: number }[];
}

/** Groupes et catégories, dans l'ordre du jeu. `entries` est déjà dans cet ordre. */
export function treeOf(content: Content, entries: Entry[], objectives: ObjectiveStates): Branch[] {
  const out = new Map<string, Branch>();
  for (const e of entries) {
    const branch = out.get(e.group) ?? { id: e.group, name: e.group === NONE ? t("codex.uncategorized") : name(content, `groups.${e.group}`), done: 0, total: 0, categories: [] };
    out.set(e.group, branch);
    let leaf = branch.categories.at(-1);
    if (leaf?.id !== e.category) {
      const icon = content.categories[e.category]?.icon;
      leaf = { id: e.category, name: categoryName(content, e.category), done: 0, total: 0, ...(icon ? { icon: iconUrl(icon) } : {}) };
      branch.categories.push(leaf);
    }
    const n = objectives.get(e.id)?.status === "ACHIEVED" ? 1 : 0;
    for (const x of [branch, leaf]) {
      x.done += n;
      x.total++;
    }
  }
  return [...out.values()];
}

/** Éléments d'un succès. `obtained` : indices lus dans l'API. */
export function elementsOf(content: Content, id: string, obtained: number[], done: boolean): { name: string; hint?: string; done: boolean }[] {
  const out: { name: string; hint?: string; done: boolean }[] = [];
  const have = new Set(obtained);
  // Un élément sans nom dans l'API laisse un trou dans la numérotation.
  for (let n = 0, gap = 0; gap < 20; n++) {
    const key = `elements.${id}.${n}`;
    if (content.texts[`${key}.title`] === undefined) {
      gap++;
      continue;
    }
    gap = 0;
    const hint = content.texts[`${key}.hint`];
    out.push({ name: name(content, key), done: done || have.has(n), ...(hint ? { hint } : {}) });
  }
  return out;
}
