/** Ce que l'écran affiche, à partir de ce que le moteur a choisi. Aucune décision ici (I5). */
import type { ActionState, ObjectiveStates, Proposal, Worth } from "../../../engine/src/index.ts";
import { amount, t } from "../i18n/i18n.ts";
import type { Content } from "./content.ts";
import type { Change } from "./journal.ts";
import type { Point } from "./map.ts";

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
  coord: Point;
}

export interface Link {
  url: string;
  /** Langue de la page : anglais faute de version française. */
  language: string;
}

const WIKIS: Record<string, string> = { en: "https://wiki.guildwars2.com/wiki/", fr: "https://wiki-fr.guildwars2.com/wiki/" };

/** Page du wiki d'un succès, dans la langue voulue, sinon en anglais. */
export function wikiOf(content: Content, id: string, language: string): Link | undefined {
  const titles = content.objectives[id]?.wiki;
  const found = [language, "en"].find((l) => titles?.[l] !== undefined && WIKIS[l] !== undefined);
  if (found === undefined) return undefined;
  const [page, section] = titles![found]!.split("#");
  const encode = (text: string): string => encodeURIComponent(text.replaceAll(" ", "_")).replaceAll("%2F", "/").replaceAll("%3A", ":");
  return { url: `${WIKIS[found]}${encode(page!)}${section ? `#${encode(section)}` : ""}`, language: found };
}

const ICONS = "https://render.guildwars2.com/file/";
export const iconUrl = (ref: string): string => `${ICONS}${ref}.png`;

/** Icône officielle du succès, sinon celle de sa catégorie. */
export function iconOf(content: Content, id: string): string | undefined {
  const o = content.objectives[id];
  const ref = o?.icon ?? (o?.category === undefined ? undefined : content.categories[o.category]?.icon);
  return ref === undefined ? undefined : iconUrl(ref);
}

const STORIES = new WeakMap<Content, Set<string>>();

/** Succès à faire dans une étape d'histoire, d'après les guides. Sans guide, rien n'est affirmé. */
export function inStory(content: Content, id: string): boolean {
  let found = STORIES.get(content);
  if (!found) {
    found = new Set(Object.values(content.pack.actions).filter((a) => a.type === "STORY").flatMap((a) => a.contributes.map((c) => c.objective)));
    STORIES.set(content, found);
  }
  return found.has(id);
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

/** Recherche du Bus Magique, en français seulement ; trois caractères au moins. Rien n'est lu chez lui (D75). */
export function busOf(content: Content, id: string, language: string): string | undefined {
  const query = name(content, `objectives.${id}`);
  return language === "fr" && query.length >= 3 ? `https://www.lebusmagique.fr/search/site/?q=${encodeURIComponent(query)}` : undefined;
}

export interface Waypoints {
  list: Waypoint[];
  /** Vrai : le premier est le plus proche à vol d'oiseau, ou le seul. Faux : position de la cible inconnue, aucun ne vaut mieux qu'un autre. */
  sorted: boolean;
  /** Cible, si sa position est connue ; `exact` faux : centre du secteur. */
  target?: { coord: Point; exact: boolean };
}

export function waypointsOf(content: Content, action: string): Waypoints {
  const { location, event } = content.pack.actions[action] ?? {};
  const id = location ?? (event === undefined ? undefined : content.pack.events[event]?.location);
  const place = id === undefined ? undefined : content.locations[id];
  if (!place) return { list: [], sorted: false };
  const distance = ([x, y]: [number, number]): number => (place.coord ? Math.hypot(x - place.coord[0], y - place.coord[1]) : 0);
  const list = (place.waypoints ?? [])
    .flatMap((w) => {
      const found = content.waypoints[w];
      return found ? [{ name: name(content, `waypoints.${w}`), code: found.code, coord: found.coord, far: distance(found.coord) }] : [];
    })
    .sort((a, b) => a.far - b.far)
    .map(({ name, code, coord }) => ({ name, code, coord }));
  return { list, sorted: place.coord !== undefined || list.length === 1, ...(place.coord ? { target: { coord: place.coord, exact: place.kind === "POINT" } } : {}) };
}

export function whyTexts(content: Content, p: Proposal): string[] {
  const quote = (id: string): string => `« ${name(content, `objectives.${id}`)} »`;
  // Favoris, but et horaires ont leur propre place à l'écran.
  return p.why.filter((x) => x.code !== "FOR_FAVORITES" && x.code !== "FOR_GOAL" && x.code !== "EVENT_OPEN" && x.code !== "EVENT_SOON").map((x) => {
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

/** Or et argent, arrondis : « 8,9 po », « 25 pa ». */
export const money = (copper: number): string =>
  copper >= 10_000 ? t("money.gold", { amount: amount(copper / 10_000) }) : t("money.silver", { amount: amount(copper / 100) });

/** Ce que l'action rapporte selon le but ; « à la clé » si elle ne suffit pas à l'obtenir. `short` se lit suivi de l'icône. */
export function worthOf(goal: string, { now, next }: Worth): { text: string; short?: string } {
  const sure = goal === "points" ? now > 0 : now >= next;
  const value = sure ? now : next;
  const gain = goal === "points" ? t("goal.gain.points", { n: value }) : t("goal.gain.coins", { amount: money(value) });
  const text = t(sure ? "goal.sure" : "goal.ahead", { gain });
  return goal === "points" ? { text, short: sure ? String(value) : t("goal.ahead", { gain: value }) } : { text };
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

export interface ChangeLine {
  name: string;
  text: string;
  detail?: string;
  icon?: string;
  done: boolean;
}

const BY_API = new WeakMap<Content, Map<number, string>>();

/** Une ligne du journal. Ce que le contenu ne connaît pas est désigné par son identifiant. */
export function changeLine(content: Content, change: Change): ChangeLine {
  switch (change.kind) {
    case "MASTERY": return { name: t("journal.mastery", { id: change.id }), text: t("journal.level", { level: change.level }), done: false };
    case "STEPS": {
      const names = change.quests.map((quest) => {
        const action = Object.entries(content.actions).find(([, a]) => a.quest === quest)?.[0];
        return action === undefined ? t("journal.step", { id: quest }) : content.texts[`actions.${action}.title`] ?? action;
      });
      return { name: t("journal.steps", { character: change.character }), text: names.join(", "), done: false };
    }
    case "PROGRESS": {
      let ids = BY_API.get(content);
      if (!ids) BY_API.set(content, (ids = new Map(Object.entries(content.objectives).map(([id, o]) => [o.api, id]))));
      const id = ids.get(change.api);
      const icon = id === undefined ? undefined : iconOf(content, id);
      const count = (n: number | null): string => (n === null ? "?" : String(n));
      const moved = change.to !== null && change.from !== change.to;
      // Sans valeur précédente, l'API ne connaissait pas encore le succès, ou ne le comptait pas.
      const step = !moved ? t("journal.changed") : change.from === null ? t("journal.reached", { to: count(change.to) }) : t("journal.progress", { from: count(change.from), to: count(change.to) });
      const detail = id === undefined ? "" : change.elements.map((e) => content.texts[`elements.${id}.${e}.title`]).filter((x) => x !== undefined).join(", ");
      return {
        name: id === undefined ? t("journal.unknown", { id: change.api }) : name(content, `objectives.${id}`),
        text: change.done ? (moved ? `${t("codex.done")} · ${step}` : t("codex.done")) : step, done: change.done,
        ...(detail ? { detail } : {}), ...(icon === undefined ? {} : { icon }),
      };
    }
  }
}
