/** État du joueur et gestes : fonctions pures, chaque geste rend un nouvel état. */
import { periodAt, type AccessFact, type ActionState, type Context, type Execution, type Facts, type Goal, type Proposal, type Question, type Refusal } from "../../../engine/src/index.ts";
import { offersAt, type Reading } from "../api/gw2.ts";
import type { Content } from "./content.ts";
import { VALIDATION, vaultFacts } from "./vault.ts";
import { hiddenRefusals } from "./filters.ts";
import { festivalOpen } from "./view.ts";

/** Modes de jeu (D88) ; absent : *Objectif*. */
export const MODES = ["routine", "fractals", "objective", "rewards", "farm"] as const;
export type ModeName = (typeof MODES)[number];
export const modeOf = (saved: Saved): ModeName => saved.mode ?? "objective";

/** Récompenses visées en mode *Récompenses* (D78). */
export const GOALS = ["points", "coins"] as const;
export type GoalName = (typeof GOALS)[number];
const PREFER: Record<GoalName, Goal["prefer"]> = { points: "NOW", coins: "MOST" };

/** Conservé dans le navigateur. */
export interface Saved {
  favorites: string[];
  accesses: AccessFact[];
  executions: Execution[];
  character?: string;
  place?: string;
  /** En mode *Récompenses* ; absent : points. */
  goal?: GoalName;
  mode?: ModeName;
  /** Festivals que le joueur ne fait pas (D88). */
  festivalsOff?: string[];
  /** Familles d'action décochées dans les filtres (`filters.ts`) ; absent : toutes cochées. */
  hidden?: string[];
  /** « Dans l'heure » : montrer les événements en cours ; absent : cachés. */
  running?: boolean;
}

/** Oublié à la fermeture. */
export interface Session {
  refusals: Refusal[];
  postponed: string[];
  chosen?: string;
}

export interface State {
  saved: Saved;
  session: Session;
}

export const emptySaved = (): Saved => ({ favorites: [], accesses: [], executions: [] });
export const initial = (saved: Saved = emptySaved()): State => ({ saved, session: { refusals: [], postponed: [] } });

/**
 * L'API sert des données différées : une lecture ne dément que ce qui est plus vieux que ce délai.
 * Valeur prudente, à mesurer (docs/CLIENT.md §6).
 */
const MINUTE = 60_000;
export const API_DELAY = 10 * MINUTE;

/** `now` : un programme lu avant la dernière remise ne compte plus (D89) ; absent, l'heure de la lecture. */
export function factsOf(content: Content, saved: Saved, reading: Reading | undefined, now?: number): Facts {
  if (!reading) return { accesses: saved.accesses, executions: saved.executions };
  const when = now ?? reading.at;
  const at = reading.at - API_DELAY;
  const rows = new Map(reading.achievements.map((r) => [r.id, r]));
  const progress: NonNullable<Facts["reading"]>["progress"] = {};
  for (const [id, { api }] of Object.entries(content.objectives)) {
    const r = rows.get(api);
    if (r) progress[id] = { current: r.current ?? 0, done: r.done ?? false, elements: r.bits ?? [] };
  }
  const offers: Record<string, boolean> = {};
  // Programme lu avant la dernière remise : inconnu (D89).
  const listing = offersAt(reading) >= lastReset(content, when);
  for (const [id, { api, category, reset }] of listing ? Object.entries(content.objectives) : []) {
    const listed = reset && category !== undefined ? reading.offers?.[String(category)] : undefined;
    if (listed) offers[id] = listed.includes(api);
  }
  // Chambre forte : seuls les objectifs attribués sont dans le pack, tous au programme.
  const vault = vaultFacts(content, reading, when);
  Object.assign(progress, vault.progress);
  Object.assign(offers, vault.listed);
  return {
    reading: { at, progress },
    ...(reading.offers || reading.vault ? { offers: { at: reading.at, listed: offers } } : {}),
    accesses: [...saved.accesses, ...masteries(content, reading, at), ...owned(content, reading, at)],
    executions: [...saved.executions, ...steps(content, saved.character, reading, at)],
  };
}

/**
 * Le sens du niveau n'est pas prouvé (compté depuis 0 ou depuis 1) : un accès n'est reconnu que s'il est acquis dans les deux cas.
 * Sinon il reste inconnu, jamais refusé (R15).
 */
/** Accès ouverts par un contenu possédé (D85). Sans lui, l'accès reste à confirmer : un épisode a pu être acquis autrement. */
function owned(content: Content, reading: Reading, at: number): AccessFact[] {
  const access = new Set(reading.access ?? []);
  return Object.entries(content.unlocks).flatMap(([unlock, { access: by }]): AccessFact[] => (by?.some((x) => access.has(x)) ? [{ unlock, value: true, at }] : []));
}

function masteries(content: Content, reading: Reading, at: number): AccessFact[] {
  const levels = new Map(reading.masteries.map((m) => [m.id, m.level]));
  return Object.entries(content.unlocks).flatMap(([unlock, { mastery }]): AccessFact[] =>
    mastery && (levels.get(mastery[0]) ?? -1) >= mastery[1] ? [{ unlock, value: true, at }] : [],
  );
}

/** Étapes d'histoire listées par l'API pour le personnage choisi (D68). */
function steps(content: Content, character: string | undefined, reading: Reading, at: number): Execution[] {
  const listed = new Set(character === undefined ? [] : reading.quests[character]);
  return Object.entries(content.actions).flatMap(([action, { quest }]): Execution[] =>
    quest !== undefined && listed.has(quest) && character !== undefined ? [{ action, state: "COMPLETED", at, observed: true, character }] : [],
  );
}

/**
 * Objectifs prioritaires du mode (D88), passés au moteur comme des favoris : *Routine*, les périodiques au programme (chambre forte,
 * quotidiens, festivals faits) hors fractales ; *Fractales*, les succès des catégories du mode, périodiques au programme seulement ;
 * *Objectif*, les favoris ; sinon aucun. `listed` : programme lu (`Facts.offers.listed`). `now` : en *Routine*, écarte les
 * festivals fermés ou sans dates (D99).
 */
export function focusOf(content: Content, saved: Saved, listed: Readonly<Record<string, boolean>> = {}, now?: number): string[] {
  const fractal = new Set(content.modes?.fractals ?? []);
  const off = new Set(saved.festivalsOff ?? []);
  const objectives = Object.entries(content.pack.objectives);
  const category = (id: string): number => content.objectives[id]?.category ?? NaN;
  switch (modeOf(saved)) {
    case "routine":
      return objectives
        .filter(([id, o]) => o.reset && listed[id] === true && !fractal.has(category(id)))
        .filter(([, o]) => !o.festival || (!off.has(o.festival) && (now === undefined || festivalOpen(content, o.festival, now))))
        .map(([id]) => id);
    case "fractals":
      return objectives.filter(([id, o]) => fractal.has(category(id)) && (!o.reset || listed[id] === true)).map(([id]) => id);
    case "objective":
      // Un favori retiré du jeu ne doit pas bloquer l'application.
      return saved.favorites.filter((id) => content.pack.objectives[id]);
    default:
      return [];
  }
}

/**
 * Rang des objectifs du mode (D88, D99) : en *Routine*, chambre forte quotidienne, puis hebdomadaire, puis les autres quotidiens,
 * puis les autres hebdomadaires ; ailleurs, aucun.
 */
export function priorityOf(content: Content, saved: Saved, focus: readonly string[]): Record<string, number> {
  if (modeOf(saved) !== "routine") return {};
  const rank = (id: string): number => {
    const o = content.pack.objectives[id];
    return (o?.validation === VALIDATION ? 0 : 2) + (o?.reset?.period === "WEEK" ? 1 : 0);
  };
  return Object.fromEntries(focus.map((id) => [id, rank(id)]));
}

/** `listed` : programme lu, pour les modes qui s'y limitent. */
export function contextOf(content: Content, { saved, session }: State, now: number, listed?: Readonly<Record<string, boolean>>): Context {
  const goal = saved.goal ?? "points";
  const favorites = focusOf(content, saved, listed, now);
  const priority = priorityOf(content, saved, favorites);
  return {
    now, active: content.active, refusals: [...session.refusals, ...hiddenRefusals(content, saved.hidden)], postponed: session.postponed,
    favorites,
    ...(Object.keys(priority).length > 0 ? { priority } : {}),
    ...(modeOf(saved) === "rewards" ? { goal: { value: goal, prefer: PREFER[goal] } } : {}),
    ...(saved.festivalsOff?.length ? { festivalsOff: saved.festivalsOff } : {}),
    ...(saved.character === undefined ? {} : { character: saved.character }),
    ...(saved.place === undefined ? {} : { place: saved.place }),
    ...(session.chosen === undefined ? {} : { chosen: session.chosen }),
  };
}

const unchosen = ({ chosen: _, ...session }: Session): Session => session;

export function complete(s: State, p: Proposal, now: number): State {
  const { character } = s.saved;
  const execution: Execution = { action: p.state.action, state: "COMPLETED", at: now, ...(character === undefined ? {} : { character }) };
  return { saved: { ...s.saved, place: p.place, executions: [...s.saved.executions, execution] }, session: unchosen(s.session) };
}

/** Jusqu'à la fin de l'occurrence pour un événement à horaire, sinon jusqu'à la fin de la session. */
export function refuse(s: State, { action, window }: ActionState): State {
  return { ...s, session: { ...unchosen(s.session), refusals: [...s.session.refusals, { action, until: window?.until ?? null }] } };
}

export const restoreRefusals = (s: State): State => ({ ...s, session: { ...s.session, refusals: [] } });

export function choose(s: State, action: string, place: string): State {
  return { saved: { ...s.saved, place }, session: { ...s.session, chosen: action } };
}

export function toggleFavorite(s: State, id: string): State {
  const { favorites } = s.saved;
  return { ...s, saved: { ...s.saved, favorites: favorites.includes(id) ? favorites.filter((f) => f !== id) : [...favorites, id] } };
}

export function moveTo(s: State, place: string | undefined): State {
  const { place: _, ...rest } = s.saved;
  return { saved: place === undefined ? rest : { ...rest, place }, session: unchosen(s.session) };
}

export function playFor(s: State, goal: GoalName | undefined): State {
  const { goal: _, ...rest } = s.saved;
  return { saved: goal === undefined ? rest : { ...rest, goal }, session: unchosen(s.session) };
}

/** Change de mode (D88) ; l'action choisie ne vaut plus. */
export function playMode(s: State, mode: ModeName): State {
  return { saved: { ...s.saved, mode }, session: unchosen(s.session) };
}

/** Le joueur fait ou ne fait pas un festival (D88). */
/** Coche ou décoche une famille d'action. */
export function toggleFamily(s: State, family: string): State {
  const hidden = s.saved.hidden ?? [];
  return { ...s, saved: { ...s.saved, hidden: hidden.includes(family) ? hidden.filter((f) => f !== family) : [...hidden, family] } };
}

export const toggleRunning = (s: State): State => ({ ...s, saved: { ...s.saved, running: !s.saved.running } });

export function toggleFestival(s: State, festival: string): State {
  const off = s.saved.festivalsOff ?? [];
  const next = off.includes(festival) ? off.filter((f) => f !== festival) : [...off, festival];
  return { ...s, saved: { ...s.saved, festivalsOff: next } };
}

export function playAs(s: State, character: string | undefined): State {
  const { character: _, ...rest } = s.saved;
  return { ...s, saved: character === undefined ? rest : { ...rest, character } };
}

export function postpone(s: State, q: Question): State {
  return { ...s, session: { ...s.session, postponed: [...s.session.postponed, q.id] } };
}

/** Une réponse par accès demandé. */
export function answer(s: State, content: Content, answers: Record<string, boolean>, now: number): State {
  const { character } = s.saved;
  const added = Object.entries(answers).flatMap(([unlock, value]): AccessFact[] => {
    if (content.pack.unlocks[unlock]?.scope !== "CHARACTER") return [{ unlock, value, at: now }];
    return character === undefined ? [] : [{ unlock, value, at: now, character }];
  });
  const same = (a: AccessFact, b: AccessFact): boolean => a.unlock === b.unlock && a.character === b.character;
  return { ...s, saved: { ...s.saved, accesses: [...s.saved.accesses.filter((a) => !added.some((b) => same(a, b))), ...added] } };
}

/** Une réalisation que l'API n'a pas confirmée est retirée : l'action est à refaire. */
export function withdraw(s: State, action: string): State {
  return { ...s, saved: { ...s.saved, executions: s.saved.executions.filter((x) => x.action !== action) } };
}

/** Après une lecture : un autre compte ne reçoit pas les faits du précédent ; les favoris et le but restent. */
export function reconcile(s: State, previous: Reading | undefined, reading: Reading): State {
  const { character, ...rest } = s.saved;
  if (previous && previous.account !== reading.account) return initial({ ...emptySaved(), favorites: rest.favorites, ...(rest.goal === undefined ? {} : { goal: rest.goal }) });
  return character === undefined || reading.characters.includes(character) ? s : { ...s, saved: rest };
}

const RETRIES = [15, 30, 60, 120, 300];

/** Attente avant de retenter une lecture, en ms, selon le nombre d'échecs de suite : courte, puis de plus en plus longue pour ménager l'API. */
export const retryDelay = (failures: number): number => RETRIES[Math.min(Math.max(failures, 1), RETRIES.length) - 1]! * 1000;

/** Faut-il relire pour confirmer une réalisation ? */
/** Cadences de lecture du compte (D89). */
export const EVERY = 5 * MINUTE;
export const BACK = 2 * MINUTE;
export const AFTER_RESET = 2 * MINUTE;
export const OLD = 15 * MINUTE;

/** Début de la période en cours la plus récente parmi les remises du contenu ; 0 s'il n'en a aucune. */
export function lastReset(content: Content, now: number): number {
  return Math.max(0, ...content.resets.map((r) => periodAt(r.period, r.at, now).from));
}

/**
 * Faut-il relire le compte ? `tried` : dernier essai, réussi ou non ; `gap` : délai depuis, `EVERY` ou `BACK` au retour sur la page.
 * Aussi : `AFTER_RESET` après une remise, et une réalisation assez ancienne pour que l'API la montre.
 */
export function readingDue(content: Content, saved: Saved, reading: Reading | undefined, tried: number, now: number, gap = EVERY): boolean {
  if (!reading) return false;
  const last = Math.max(reading.at, tried);
  if (now - last >= gap) return true;
  const reset = lastReset(content, now) + AFTER_RESET;
  if (last < reset && reset <= now) return true;
  return saved.executions.some((x) => x.at + API_DELAY > reading.at && x.at + API_DELAY < now && x.at + API_DELAY > tried);
}

/** État de la dernière lecture : absente, récente, ou ancienne (`OLD`, ou antérieure à une remise). */
export function freshnessOf(content: Content, reading: Reading | undefined, now: number): "NEVER" | "FRESH" | "OLD" {
  if (!reading) return "NEVER";
  return now - reading.at > OLD || reading.at < lastReset(content, now) ? "OLD" : "FRESH";
}
