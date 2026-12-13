/** Ce que l'écran affiche, à partir de ce que le moteur a choisi. Aucune décision ici (I5). */
import type { ActionState, ObjectiveStates, Proposal, Worth } from "../../../engine/src/index.ts";
import { festivalAt, periodAt, required } from "../../../engine/src/index.ts";
import { amount, day, hour, t } from "../i18n/i18n.ts";
import type { Content } from "./content.ts";
import type { Change } from "./journal.ts";
import type { Point } from "./map.ts";
import { wholeOf } from "./vault.ts";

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

/** Épisode d'une action d'histoire : l'accès requis qui regroupe des étapes (`group`). */
export function episodeOf(content: Content, action: string): string | undefined {
  const a = content.pack.actions[action];
  if (a?.type !== "STORY") return undefined;
  const groups = new Set(Object.values(content.pack.unlocks).flatMap((u) => (u.group === undefined ? [] : [u.group])));
  const found = [...required(a.conditions)].find((c) => c.startsWith("unlock:") && groups.has(c.slice("unlock:".length)));
  return found === undefined ? undefined : name(content, `unlocks.${found.slice("unlock:".length)}`);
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
  return waypointsAt(content, location ?? (event === undefined ? undefined : content.pack.events[event]?.location));
}

/** Points de passage d'un lieu du pack, le plus proche d'abord si sa position est connue. */
export function waypointsAt(content: Content, id: string | undefined): Waypoints {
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
  // Favoris, but, « en passant » et horaires ont leur propre place à l'écran.
  return p.why.filter((x) => x.code !== "FOR_FAVORITES" && x.code !== "FOR_GOAL" && x.code !== "IN_PASSING" && x.code !== "EVENT_OPEN" && x.code !== "EVENT_SOON").map((x) => {
    const key = `why.${x.code}`;
    switch (x.code) {
      case "COMPLETES_OBJECTIVES": return t(key, { objectives: x.objectives.map(quote).join(", ") });
      case "NEAREST_META": return x.left === null ? t("why.ADVANCES_OBJECTIVES", { objectives: quote(x.objective) }) : t(key, { objective: quote(x.objective), n: x.left });
      case "ADVANCES_OBJECTIVES":
        return t(key, { objectives: x.gains.map((g) => (g.remaining === null ? quote(g.objective) : t("why.left", { objective: quote(g.objective), n: g.remaining }))).join(", ") });
      case "UNLOCKS_ACTIONS": return t(key, { n: x.count });
      case "BEFORE_RESET": return t(key, { n: x.chances, date: day(x.until), hour: hour(x.until) });
      default: return t(key);
    }
  });
}

/** Or et argent, arrondis : « 8,9 po », « 25 pa ». */
export const money = (copper: number): string =>
  copper >= 10_000 ? t("money.gold", { amount: amount(copper / 10_000) }) : t("money.silver", { amount: amount(copper / 100) });

/** Un gain : `short` se lit suivi de l'icône, `text` la remplace ou l'explique. */
export interface Gain {
  text: string;
  short: string;
  /** Nom dans `Content.icons`. */
  icon: string;
  /** Gagné en revendant des objets. */
  sale: boolean;
  /** Estimé d'après le contenu moyen de ce coffre (identifiant d'objet, D82). */
  chest?: string;
}

function gainOf(goal: string, value: number, sale: boolean, chest?: { id: string; name: string } | undefined): Gain {
  if (goal === "points") return { text: t("goal.gain.points", { n: value }), short: amount(value), icon: "achievement_points", sale };
  if (goal === "acclaim") return { text: t("goal.gain.acclaim", { n: value }), short: amount(value), icon: "acclaim", sale };
  const gold = value >= 10_000;
  const text = chest ? t("goal.gain.chest", { amount: money(value), chest: chest.name }) : t(sale ? "goal.gain.sale" : "goal.gain.coins", { amount: money(value) });
  return { text, short: amount(value / (gold ? 10_000 : 100)), icon: gold ? "coin_gold" : "coin_silver", sale, ...(chest ? { chest: chest.id } : {}) };
}

/** Ce que l'action rapporte selon le but ; « à la clé » si elle ne suffit pas à l'obtenir. */
export function worthOf(
  goal: string, { now, next }: Worth, resold: (value: number) => boolean = () => false, chested: (value: number) => { id: string; name: string } | undefined = () => undefined,
): Gain {
  const sure = goal === "points" ? now > 0 : now >= next;
  const value = sure ? now : next;
  const chest = goal === "points" ? undefined : chested(value);
  const { text, short, icon, sale } = gainOf(goal, value, resold(value), chest);
  return { text: t(sure ? "goal.sure" : "goal.ahead", { gain: text }), short: sure ? short : t("goal.ahead", { gain: short }), icon, sale, ...(chest ? { chest: chest.id } : {}) };
}

/** Total d'une valeur sur tous les paliers d'un succès. */
/** Objectifs de la chambre forte : valeurs portées par le seul pack. */
export const totalOf = (content: Content, id: string, value: string): number =>
  ((content.objectives[id] ?? content.pack.objectives[id])?.values?.[value] ?? []).reduce((a, b) => a + b, 0);

/** Part en cuivre des objets à revendre : ce qui, dans l'or d'un succès, n'est pas donné en pièces. */
function saleOf(content: Content, id: string): number {
  const given = (content.objectives[id]?.rewards ?? []).reduce((sum, r) => sum + (r.type === "Coins" ? r.count ?? 0 : 0), 0);
  return Math.max(0, totalOf(content, id, "coins") - given - guessOf(content, id));
}

const guessOf = (content: Content, id: string): number => content.objectives[id]?.estimated?.coins ?? 0;

/** Premier coffre estimé d'un succès : identifiant et nom (D82). */
function chestOf(content: Content, id: string): { id: string; name: string } | undefined {
  const item = content.objectives[id]?.estimated?.items[0];
  return item === undefined ? undefined : { id: String(item), name: name(content, `items.${item}`) };
}

/** L'or d'une action vient-il d'un coffre estimé ? Même rapprochement que `resoldBy()`. */
export function chestBy(content: Content, action: string, value: number): { id: string; name: string } | undefined {
  const near = (content.pack.actions[action]?.contributes ?? []).flatMap(({ objective }) => [objective, ...lineagesOf(content, objective).flat()]);
  const exact = near.filter((id) => totalOf(content, id, "coins") === value);
  return (exact.length > 0 ? exact : near).map((id) => (guessOf(content, id) > 0 ? chestOf(content, id) : undefined)).find((x) => x !== undefined);
}

/** Cet or, gagné par l'action, vient-il de la revente ? Le succès qui vaut ce montant le dit ; sinon, tous ceux que l'action rapproche. */
export function resoldBy(content: Content, action: string, value: number): boolean {
  const near = (content.pack.actions[action]?.contributes ?? []).flatMap(({ objective }) => [objective, ...lineagesOf(content, objective).flat()]);
  const exact = near.filter((id) => totalOf(content, id, "coins") === value);
  return (exact.length > 0 ? exact : near).some((id) => saleOf(content, id) > 0);
}

/** Points, pièces et revente que rapportent des succès en entier, qu'ils soient achevés ou non ; rien pour une valeur nulle. */
export function gainsOf(content: Content, ids: readonly string[]): Gain[] {
  const sum = (of: (id: string) => number): number => ids.reduce((total, id) => total + of(id), 0);
  const sale = sum((id) => saleOf(content, id));
  const guess = sum((id) => guessOf(content, id));
  const chest = ids.map((id) => chestOf(content, id)).find((x) => x !== undefined);
  const parts: [string, number, boolean, ({ id: string; name: string } | undefined)?][] = [
    ["points", sum((id) => totalOf(content, id, "points")), false], ["coins", sum((id) => totalOf(content, id, "coins")) - sale - guess, false], ["coins", sale, true], ["coins", guess, false, chest],
    ["acclaim", sum((id) => totalOf(content, id, "acclaim")), false],
  ];
  return parts.filter(([, value]) => value > 0).map((x) => gainOf(...x));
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

/** Objectif de la chambre forte : « Chambre forte du sorcier · quotidien », hebdomadaire ou spécial selon sa remise ; sinon rien. */
export function vaultLabel(content: Content, id: string): string | undefined {
  if (content.vault?.objectives[id] === undefined) return undefined;
  const period = content.pack.objectives[id]?.reset?.period;
  return `${t("vault.title")} · ${t(`vault.period.${period === "DAY" ? "daily" : period === "WEEK" ? "weekly" : "special"}`)}`;
}

/** Étape d'un objectif de la chambre forte que fait avancer une action ou un événement. `from`, `to` : `null` si inconnu. */
export interface VaultStep {
  id: string;
  label: string;
  title: string;
  from: number | null;
  to: number | null;
  target: number;
  /** Acclamations à la fin de l'objectif, pas à l'étape. */
  acclaim: number;
  done: boolean;
  /** `to` est un maximum : tous les événements du méta-événement faits (D101). */
  upTo: boolean;
}

/** Objectifs de la chambre forte servis par ces actions : à faire d'abord, avec l'avancement que donne une réalisation. */
export function vaultSteps(content: Content, objectives: ObjectiveStates | undefined, actions: readonly string[]): VaultStep[] {
  const amounts = new Map<string, number>();
  const exact = new Set<string>();
  for (const action of actions) {
    for (const c of content.pack.actions[action]?.contributes ?? []) {
      if (c.element !== undefined || vaultLabel(content, c.objective) === undefined) continue;
      amounts.set(c.objective, Math.max(amounts.get(c.objective) ?? 0, c.amount));
      if (wholeOf(content.vault?.objectives[c.objective]?.match ?? []).has(action)) exact.add(c.objective);
    }
  }
  return [...amounts]
    .map(([id, amount]): VaultStep => {
      const o = objectives?.get(id);
      const target = o?.target ?? content.pack.objectives[id]?.tiers.at(-1) ?? 1;
      const from = o?.current ?? null;
      return {
        id, label: vaultLabel(content, id)!, title: name(content, `objectives.${id}`), from, to: from === null ? null : Math.min(target, from + amount), target,
        acclaim: content.pack.objectives[id]?.values?.acclaim?.at(-1) ?? 0, done: o?.status === "ACHIEVED", upTo: amount > 1 && !exact.has(id),
      };
    })
    .sort((a, b) => Number(a.done) - Number(b.done) || a.label.localeCompare(b.label) || a.title.localeCompare(b.title));
}

/** Actions faites pendant un événement à horaire. */
export const eventActions = (content: Content, event: string): string[] =>
  Object.entries(content.pack.actions).filter(([id, a]) => a.event === event || id === event).map(([id]) => id);

/** Objectifs hors chambre forte : leurs gains s'affichent tels quels ; ceux de la chambre forte ont leur ligne (`vaultSteps`). */
export const outsideVault = (content: Content, ids: readonly string[]): string[] => ids.filter((id) => vaultLabel(content, id) === undefined);

/**
 * Icône officielle d'un mode : Acclamations astrales (*Routine*), catégorie des fractales, points de succès (*Récompenses*),
 * événement (*Farm*) ; *Objectif* : aucune, l'étoile est dessinée.
 */
export function modeIcon(content: Content, mode: string): string | undefined {
  const fractal = content.modes?.fractals?.[0];
  const ref = mode === "routine" ? content.icons.acclaim
    : mode === "fractals" ? (fractal === undefined ? undefined : content.categories[fractal]?.icon)
    : mode === "rewards" ? content.icons.achievement_points
    : mode === "farm" ? content.icons.special_event : undefined;
  return ref === undefined ? undefined : iconUrl(ref);
}

/** Part de la période sous laquelle un objectif périodique est signalé comme presque fini (horloge). */
export const CLOSING_SHARE = 0.15;

/** Fin de période d'un objectif périodique s'il reste moins de `CLOSING_SHARE` de la période ; sinon rien. */
export function closingOf(content: Content, id: string, now: number): number | undefined {
  const reset = content.pack.objectives[id]?.reset;
  if (!reset) return undefined;
  const { from, until } = periodAt(reset.period, reset.at, now);
  return until - now < CLOSING_SHARE * (until - from) ? until : undefined;
}

/** Temps restant : « 2 h 05 », « 45 min ». */
export function leftText(ms: number): string {
  const minutes = Math.max(0, Math.ceil(ms / 60_000));
  return minutes < 60 ? t("left.minutes", { n: minutes }) : t("left.hours", { h: Math.floor(minutes / 60), m: String(minutes % 60).padStart(2, "0") });
}

/** Icône officielle d'une famille d'action (`filters.ts`) ; aucune pour une convergence ou une autre action. */
export function familyIcon(content: Content, family: string): string | undefined {
  const key = ({ EVENT: "special_event", META_EVENT: "meta_event", WORLD_BOSS: "world_boss", FRACTAL: "fractal", STORY: "story" } as Record<string, string>)[family];
  const ref = key === undefined ? undefined : content.icons[key];
  return ref === undefined ? undefined : iconUrl(ref);
}

/** Icône commune dans « À faire » : méta-succès, succès, ou Acclamations pour un objectif de la chambre forte. */
export function objectiveIcon(content: Content, id: string): string | undefined {
  const key = content.vault?.objectives[id] !== undefined ? "acclaim" : content.pack.objectives[id]?.members?.length ? "meta_achievement" : "achievement_points";
  const ref = content.icons[key];
  return ref === undefined ? undefined : iconUrl(ref);
}

export function cardOf(content: Content, objectives: ObjectiveStates, id: string): Card {
  const o = objectives.get(id);
  const category = content.objectives[id]?.category;
  const icon = objectiveIcon(content, id);
  const vault = vaultLabel(content, id);
  return {
    ...(icon === undefined ? {} : { icon }),
    id, name: name(content, `objectives.${id}`), category: vault ?? (category === undefined ? "" : name(content, `categories.${category}`)),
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
  /** Succès concerné, s'il est connu. */
  id?: string;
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
        ...(id === undefined ? {} : { id }), ...(detail ? { detail } : {}), ...(icon === undefined ? {} : { icon }),
      };
    }
  }
}

/** Festival d'un succès (D83) : texte, et vrai s'il est désactivé. Rien pour un succès hors festival. */
/** Festivals ouverts ou d'ouverture incertaine (D83), pour choisir ceux qu'on fait (D88). */
export function festivalsNow(content: Content, now: number): { id: string; name: string }[] {
  return Object.keys(content.pack.festivals ?? {})
    .filter((id) => festivalOpen(content, id, now))
    .map((id) => ({ id, name: name(content, `festivals.${id}`) }));
}

/** Festival ouvert ou au bord de ses dates (D83) ; sans aucune date publiée : jamais proposé d'office (D99). */
export function festivalOpen(content: Content, id: string, now: number): boolean {
  return (content.pack.festivals?.[id]?.windows.length ?? 0) > 0 && festivalAt(content.pack, id, now).truth !== "FALSE";
}

/** Ce que la proposition sert dans le mode (D88) : favoris, routine ou fractales. */
export function focusText(content: Content, mode: string, ids: readonly string[]): string {
  return t(`now.for.${mode}`, { objectives: ids.map((id) => name(content, `objectives.${id}`)).join(", ") });
}

/** Ce que la proposition remplit en passant (D87). */
export function passingText(content: Content, ids: readonly string[]): string {
  return t("now.passing", { objectives: ids.map((id) => name(content, `objectives.${id}`)).join(", ") });
}

export function festivalOf(content: Content, id: string, now: number): { text: string; closed: boolean } | undefined {
  const festival = content.objectives[id]?.festival;
  if (festival === undefined) return undefined;
  const state = festivalAt(content.pack, festival, now);
  const name_ = name(content, `festivals.${festival}`);
  if (state.truth === "TRUE") return { text: t("festival.open", { festival: name_, date: day(state.until!) }), closed: false };
  if (state.truth === "UNKNOWN") return { text: t("festival.unknown", { festival: name_ }), closed: false };
  return { text: state.from === undefined ? t("festival.closed", { festival: name_ }) : t("festival.closed.next", { festival: name_, date: day(state.from) }), closed: true };
}
