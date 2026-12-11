/** Ce que l'écran affiche, à partir de ce que le moteur a choisi. Aucune décision ici (I5). */
import type { ActionState, ObjectiveStates, Proposal } from "../../../engine/src/index.ts";
import { t } from "../i18n/i18n.ts";
import type { Content } from "./content.ts";

export const name = (content: Content, key: string): string => content.texts[`${key}.title`]?.replaceAll("\n", " ") ?? key;

/** « map:1343 » ou « objective:ach-1 » ; une action sans lieu a pour lieu son méta. */
export const placeName = (content: Content, place: string): string => name(content, place.replace(/^(map|objective):/, "$1s."));

export const isMap = (place: string): boolean => place.startsWith("map:");

/** Cartes connues, par nom. */
export function maps(content: Content): { place: string; name: string }[] {
  return [...new Set(Object.values(content.locations).map((l) => `map:${l.map}`))]
    .map((place) => ({ place, name: placeName(content, place) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export interface Waypoint {
  name: string;
  code: string;
}

const ICONS = "https://render.guildwars2.com/file/";
export const iconUrl = (ref: string): string => `${ICONS}${ref}.png`;

/** Icône officielle du succès, sinon celle de sa catégorie. */
export function iconOf(content: Content, id: string): string | undefined {
  const o = content.objectives[id];
  const ref = o?.icon ?? (o?.category === undefined ? undefined : content.categories[o.category]?.icon);
  return ref === undefined ? undefined : iconUrl(ref);
}

/** Texte du jeu qui dit ce qu'il faut faire. */
export const requirementOf = (content: Content, id: string): string | undefined => content.texts[`objectives.${id}.requirement`];

export interface Label {
  /** Succès que l'action fait avancer, sous leur nom dans le jeu. */
  achievements: string[];
  /** Nom à mettre en avant : le premier succès, sinon l'action. */
  title: string;
  /** Ce qu'il faut faire. */
  task?: string;
  /** Éléments encore à obtenir, pour un succès sans guide. */
  missing: { name: string; hint?: string }[];
}

export function labelOf(content: Content, state: ActionState): Label {
  const achievements = state.gains.map((g) => g.objective);
  const guided = content.pack.actions[state.action]?.guide !== false;
  const own = content.texts[`actions.${state.action}.title`];
  const task = guided ? own : achievements.map((id) => requirementOf(content, id)).find((x) => x !== undefined);
  // Avec guide, l'action dit déjà ce qu'il faut faire.
  const missing = guided ? [] : state.gains.flatMap((g) =>
    (g.elements ?? []).map((e) => {
      const key = `elements.${g.objective}.${e}`;
      const hint = content.texts[`${key}.hint`];
      return { name: name(content, key), ...(hint ? { hint } : {}) };
    }),
  );
  const title = achievements[0] === undefined ? own ?? state.action : name(content, `objectives.${achievements[0]}`);
  return { achievements, title, missing, ...(task === undefined || task === title ? {} : { task }) };
}

export interface EventView {
  name: string;
  /** Événements qui le précèdent, dans l'ordre. */
  before: string[];
  meta?: string;
}

/** Événement du jeu auquel l'action appartient, et sa suite. */
export function eventOf(content: Content, action: string): EventView | undefined {
  const event = content.pack.actions[action]?.event;
  if (event === undefined) return undefined;
  const before: string[] = [];
  for (let n = 0; content.texts[`events.${event}.before.${n}`] !== undefined; n++) before.push(content.texts[`events.${event}.before.${n}`]!);
  const meta = content.texts[`events.${event}.meta`];
  return { name: name(content, `events.${event}`), before, ...(meta === undefined ? {} : { meta }) };
}

const PARENTS = new WeakMap<Content, Map<string, string[]>>();

function parentsOf(content: Content): Map<string, string[]> {
  let found = PARENTS.get(content);
  if (!found) {
    found = new Map();
    for (const [id, o] of Object.entries(content.pack.objectives)) for (const m of o.members ?? []) found.set(m, [...(found.get(m) ?? []), id]);
    PARENTS.set(content, found);
  }
  return found;
}

/** Métas auxquels appartient un succès : un chemin par méta, du plus général au plus proche. */
export function lineagesOf(content: Content, id: string): string[][] {
  const up = (x: string): string[][] => {
    const parents = parentsOf(content).get(x) ?? [];
    return parents.length === 0 ? [[x]] : parents.flatMap((p) => up(p).map((path) => [...path, x]));
  };
  return up(id).map((path) => path.slice(0, -1)).filter((path) => path.length > 0);
}

/** Le plus proche d'abord, à vol d'oiseau, si la position de la cible est connue. */
export function waypointsOf(content: Content, action: string): Waypoint[] {
  const { location, event } = content.pack.actions[action] ?? {};
  const id = location ?? (event === undefined ? undefined : content.pack.events[event]?.location);
  const place = id === undefined ? undefined : content.locations[id];
  if (!place) return [];
  const distance = ([x, y]: [number, number]): number => (place.coord ? Math.hypot(x - place.coord[0], y - place.coord[1]) : 0);
  return (place.waypoints ?? [])
    .flatMap((w) => {
      const found = content.waypoints[w];
      return found ? [{ name: name(content, `waypoints.${w}`), code: found.code, far: distance(found.coord) }] : [];
    })
    .sort((a, b) => a.far - b.far)
    .map(({ name, code }) => ({ name, code }));
}

export function whyTexts(content: Content, p: Proposal): string[] {
  const quote = (id: string): string => `« ${name(content, `objectives.${id}`)} »`;
  // Favoris et horaires ont leur propre place à l'écran.
  return p.why.filter((x) => x.code !== "FOR_FAVORITES" && x.code !== "EVENT_OPEN" && x.code !== "EVENT_SOON").map((x) => {
    const key = `why.${x.code}`;
    switch (x.code) {
      case "COMPLETES_OBJECTIVES": return t(key, { objectives: x.objectives.map(quote).join(", ") });
      case "NEAREST_META": return x.left === null ? t("why.ADVANCES_OBJECTIVES", { objectives: quote(x.objective) }) : t(key, { objective: quote(x.objective), n: x.left });
      case "ADVANCES_OBJECTIVES":
        return t(key, { objectives: x.gains.map((g) => (g.remaining === null ? quote(g.objective) : t("why.left", { objective: quote(g.objective), n: g.remaining }))).join(", ") });
      case "UNLOCKS_ACTIONS": return t(key, { n: x.count });
      default: return t(key);
    }
  });
}

export const doubtTexts = (content: Content, p: Proposal): string[] =>
  p.reserves.map((x) => t(`doubt.${x.code}`, "unlock" in x ? { unlock: name(content, `unlocks.${x.unlock}`) } : {}));

export interface Card {
  id: string;
  name: string;
  category: string;
  icon?: string;
  /** « 3/23 » ; « ?/23 » si la progression est inconnue. */
  progress: string;
  done: boolean;
}

export function cardOf(content: Content, objectives: ObjectiveStates, id: string): Card {
  const o = objectives.get(id);
  const category = content.objectives[id]?.category;
  const icon = iconOf(content, id);
  return {
    ...(icon === undefined ? {} : { icon }),
    id, name: name(content, `objectives.${id}`), category: category === undefined ? "" : name(content, `categories.${category}`),
    progress: o ? `${o.current === null ? "?" : Math.min(o.current, o.target)}/${o.target}` : "", done: o?.status === "ACHIEVED",
  };
}

/** Sans accents, ni majuscules, ni ponctuation. */
export const plain = (text: string): string => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/œ/g, "oe").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export type Search = (query: string) => string[];

/** Succès dont le nom contient tous les mots ; ceux qui commencent par le texte cherché d'abord. */
export function searchIn(content: Content, limit = 12): Search {
  const index = Object.keys(content.pack.objectives).map((id) => ({ id, text: plain(name(content, `objectives.${id}`)) }));
  return (query) => {
    const wanted = plain(query);
    if (wanted.length < 2) return [];
    const words = wanted.split(" ");
    return index
      .filter(({ text }) => words.every((w) => text.includes(w)))
      .sort((a, b) => Number(b.text.startsWith(wanted)) - Number(a.text.startsWith(wanted)) || a.text.localeCompare(b.text))
      .slice(0, limit)
      .map(({ id }) => id);
  };
}
