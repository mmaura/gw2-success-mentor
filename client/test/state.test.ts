import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { recommend } from "../../engine/src/index.ts";
import type { Reading } from "../src/api/gw2.ts";
import { contentOf, type RawCatalogue, type RawPack } from "../src/app/content.ts";
import * as S from "../src/app/state.ts";
import { elementsOf, entriesOf, search, treeOf, type Filter } from "../src/app/codex.ts";
import { cardOf, doubtTexts, episodeOf, eventOf, gainsOf, iconOf, inStory, lineagesOf, labelOf, maps, resoldBy, searchIn, waypointsOf, whyTexts, worthOf, wikiOf, busOf } from "../src/app/view.ts";
import fr from "../src/i18n/fr.json" with { type: "json" };
import { t } from "../src/i18n/i18n.ts";

const NOW = Date.parse("2026-12-11T18:00Z");
const MIN = 60_000;
const objective = (api: number, over: object = {}) => ({ api, tiers: [1], validation: "c", ...over });
const action = (id: string, over: object = {}) => ({ type: "OTHER", scope: "CHARACTER", repeat: { limit: "UNLIMITED" }, conditions: { all: [] }, contributes: [{ objective: id, amount: 1 }], ...over });
const base = { format: 1, validations: { c: { absent: "NOT_STARTED" } }, unlocks: {}, locations: {}, events: {}, waypoints: {} };

const guide = {
  ...base,
  objectives: { "ach-1": objective(1), "ach-2": objective(2) },
  actions: { near: action("ach-1", { location: "here", event: "boss" }), tale: action("ach-2", { type: "STORY", quest: 363, conditions: "unlock:step", unlocks: [] }) },
  events: { boss: { availability: "SCHEDULED", confidence: "VERIFIED", cycle: { lead: [], pattern: [{ open: true, minutes: 60 }] }, location: "here" } },
  unlocks: { step: { scope: "CHARACTER" }, magic: { scope: "ACCOUNT", mastery: [13, 1] }, s4: { scope: "ACCOUNT", access: ["PathOfFire"] } },
  locations: { here: { kind: "POINT", map: 5, waypoints: [1, 2], coord: [0, 0] } },
  waypoints: { 1: { code: "[&1]", coord: [9, 9] }, 2: { code: "[&2]", coord: [1, 1] } },
  texts: { fr: { "actions.near.title": "Aller là", "maps.5.title": "Carte", "waypoints.1.title": "Loin", "waypoints.2.title": "Près", "objectives.ach-1.title": "Un", "events.boss.title": "Boss.", "events.boss.before.0": "Avant", "events.boss.meta": "Grand" } },
} as unknown as RawPack;
const catalogue = {
  ...base,
  objectives: { "ach-1": objective(1, { category: 4 }), "ach-3": objective(3, { tiers: [2], category: 5, rank: 1, icon: "AB/1", values: { points: [5] }, rewards: [{ type: "Item", id: 9, count: 2 }, { type: "Title", id: 7 }, { type: "Mastery" }] }), "ach-4": objective(4, { dormant: true, category: 5, rank: 0 }), "ach-5": objective(5, { dormant: true, category: 4, values: { coins: [300] }, members: ["ach-1"], completion: "EQUIVALENT" }) },
  actions: { "cat-1": action("ach-1", { guide: false }), "cat-3": action("ach-3", { guide: false, contributes: [0, 1].map((index) => ({ objective: "ach-3", amount: 1, element: { index } })) }), "cat-4": action("ach-4", { guide: false }) },
  categories: { 4: { group: "g", order: 2, icon: "CD/4" }, 5: { group: "g", order: 1, icon: "CD/5" } }, groups: { g: { order: 0 } }, items: { 9: { icon: "EF/9" } }, icons: {},
} as unknown as RawCatalogue;
const content = contentOf([guide], catalogue, {
  "objectives.ach-1.title": "x", "objectives.ach-3.title": "Œil d'été\nvif", "objectives.ach-4.title": "L'été", "objectives.ach-3.requirement": "Long texte", "objectives.ach-5.title": "Méta", "categories.4.title": "Cat", "categories.5.title": "Autre", "groups.g.title": "Groupe", "items.9.title": "Épée", "titles.7.title": "Héros",
  "elements.ach-3.0.title": "E0", "elements.ach-3.1.title": "E1", "elements.ach-3.1.hint": "Indice",
}, "fr");

const reading = (over: Partial<Reading> = {}): Reading => ({ at: NOW, account: "acc", achievements: [], masteries: [], characters: ["A"], quests: {}, ...over });
const decide = (s: S.State, r: Reading | undefined = reading(), now = NOW) => recommend(content.pack, S.factsOf(content, s.saved, r), S.contextOf(content, s, now));
const start = S.initial();

describe("contenu", () => {
  test("le guide l'emporte, le catalogue complète", () => {
    assert.deepEqual(Object.keys(content.pack.actions).sort(), ["cat-3", "cat-4", "near", "tale"]);
    assert.equal(content.objectives["ach-1"]?.category, 4);
    assert.equal(content.texts["objectives.ach-1.title"], "Un");
  });
  test("un succès dormant n'est proposé que favori", () => {
    assert.deepEqual(content.active.sort(), ["ach-1", "ach-2", "ach-3"]);
    assert.equal(decide(S.toggleFavorite(start, "ach-4")).next?.state.action, "cat-4");
  });
});

describe("faits", () => {
  test("une lecture ne dément que ce qui est assez ancien", () => {
    const done = S.complete(start, decide(start).next!, NOW);
    assert.notEqual(decide(done, reading({ at: NOW + 5 * MIN }), NOW + 5 * MIN).next?.state.action, "near");
    const late = NOW + 11 * MIN;
    assert.deepEqual(decide(done, reading({ at: late }), late).question, { id: "confirm:near", kind: "NOT_CONFIRMED", action: "near" });
    assert.equal(decide(S.withdraw(done, "near"), reading({ at: late }), late).question?.kind, "CHARACTER");
  });
  test("panne : essais rapprochés, puis espacés", () => assert.deepEqual([0, 1, 2, 5, 99].map((n) => S.retryDelay(n) / 1000), [15, 15, 30, 300, 300]));
  test("maîtrise : reconnue seulement sans ambiguïté", () => {
    const magic = (level?: number) => S.factsOf(content, start.saved, reading({ masteries: level === undefined ? [] : [{ id: 13, level }] })).accesses.length;
    assert.deepEqual([magic(), magic(0), magic(1), magic(2)], [0, 0, 1, 1]);
  });
  test("épisode offert par une extension possédée (D85) ; sans elle, rien n'est affirmé", () => {
    const s4 = (access?: string[]) => S.factsOf(content, start.saved, reading(access ? { access } : {})).accesses.filter((a) => a.unlock === "s4");
    assert.deepEqual(s4(["GuildWars2", "PathOfFire"]), [{ unlock: "s4", value: true, at: NOW - S.API_DELAY }]);
    assert.deepEqual(s4(["GuildWars2"]), []);
    assert.deepEqual(s4(), []);
  });
  test("étapes d'histoire : celles du personnage choisi", () => {
    const r = reading({ quests: { A: [363], B: [] } });
    const doable = (who: string) => decide(S.playAs(start, who), r).situation.actions.find((a) => a.action === "tale")?.class;
    assert.deepEqual([doable("A"), doable("B")], ["READY", "TO_CONFIRM"]);
  });
  test("sans lecture, rien n'est affirmé", () => assert.equal(S.factsOf(content, start.saved, undefined).reading, undefined));
});

describe("gestes", () => {
  test("pas maintenant, puis tout reproposer", () => {
    const refused = S.refuse(start, decide(start).next!.state);
    assert.notEqual(decide(refused).next?.state.action, "near");
    assert.equal(decide(S.restoreRefusals(refused)).next?.state.action, "near");
  });
  test("le choix du joueur reste, jusqu'à ce qu'il soit fait, refusé ou qu'il se déplace", () => {
    const s = S.choose(start, "cat-3", "objective:ach-3");
    assert.deepEqual([decide(s).next?.state.action, s.saved.place], ["cat-3", "objective:ach-3"]);
    for (const after of [S.complete(s, decide(s).next!, NOW), S.refuse(s, decide(s).next!.state), S.moveTo(s, "map:5")]) assert.equal(after.session.chosen, undefined);
  });
  test("réponse : portée personnage ou compte", () => {
    const s = S.answer(S.playAs(start, "A"), content, { step: true, magic: false }, NOW);
    assert.deepEqual(s.saved.accesses, [{ unlock: "step", value: true, at: NOW, character: "A" }, { unlock: "magic", value: false, at: NOW }]);
    assert.equal(S.answer(s, content, { magic: true }, NOW + 1).saved.accesses.length, 2);
  });
  test("question remise à plus tard", () => {
    const { question } = decide(start);
    assert.equal(question?.kind, "CHARACTER");
    assert.equal(decide(S.postpone(start, question!)).question, null);
  });
  test("étoile ajoutée puis retirée", () => assert.deepEqual(S.toggleFavorite(S.toggleFavorite(start, "ach-3"), "ach-3"), start));
  test("favori disparu du jeu : ignoré", () => assert.ok(decide(S.toggleFavorite(start, "ach-999")).next));
  test("aucun geste ne modifie l'état précédent", () => {
    const before = structuredClone(start);
    const { next } = decide(start);
    S.complete(start, next!, NOW); S.refuse(start, next!.state); S.choose(start, "near", "map:5"); S.toggleFavorite(start, "ach-1");
    assert.deepEqual(start, before);
  });
  test("autre compte : seuls les favoris restent", () => {
    const s = S.playAs(S.toggleFavorite(S.complete(start, decide(start).next!, NOW), "ach-1"), "A");
    assert.deepEqual(S.reconcile(s, reading(), reading({ account: "autre" })).saved, { ...S.emptySaved(), favorites: ["ach-1"] });
    assert.equal(S.reconcile(s, reading(), reading({ characters: [] })).saved.character, undefined);
    assert.equal(S.reconcile(s, reading(), reading()), s);
  });
});

describe("affichage", () => {
  const state = (id: string) => decide(start).situation.actions.find((a) => a.action === id)!;
  test("avec guide : le succès, puis ce qu'il faut faire", () => assert.deepEqual(labelOf(content, state("near")), { achievements: ["ach-1"], title: "Un", task: "Aller là", missing: [] }));
  test("événement et sa suite", () => {
    assert.deepEqual(eventOf(content, "near"), { name: "Boss.", before: ["Avant"], meta: "Grand" });
    assert.equal(eventOf(content, "cat-3"), undefined);
  });
  test("métas d'un succès", () => assert.deepEqual([lineagesOf(content, "ach-1"), lineagesOf(content, "ach-3")], [[["ach-5"]], []]));
  test("icône : la sienne, sinon celle de sa catégorie", () => {
    assert.deepEqual(["ach-3", "ach-4", "ach-2"].map((id) => iconOf(content, id)), ["https://render.guildwars2.com/file/AB/1.png", "https://render.guildwars2.com/file/CD/5.png", undefined]);
  });
  test("chronique : l'épisode qui regroupe l'étape", () => {
    const pack = { ...content.pack, unlocks: { ...content.pack.unlocks, ep: { scope: "ACCOUNT" }, step: { scope: "CHARACTER", group: "ep" } }, actions: { ...content.pack.actions, tale: { ...content.pack.actions["tale"]!, conditions: { all: ["unlock:ep", "unlock:step"] } } } };
    const told = { ...content, pack, texts: { ...content.texts, "unlocks.ep.title": "Saison 3 – 2. Épisode" } } as typeof content;
    assert.deepEqual([episodeOf(told, "tale"), episodeOf(told, "near"), episodeOf(content, "tale")], ["Saison 3 – 2. Épisode", undefined, undefined]);
  });
  test("chronique : seulement les succès d'une étape d'histoire", () => assert.deepEqual(["ach-1", "ach-2", "ach-3"].map((id) => inStory(content, id)), [false, true, false]));
  test("sans guide : le succès, ce qui manque, le texte du jeu", () => {
    assert.deepEqual(labelOf(content, state("cat-3")), { achievements: ["ach-3"], title: "Œil d'été vif", task: "Long texte", missing: [{ name: "E0" }, { name: "E1", hint: "Indice" }] });
  });
  test("point de passage le plus proche d'abord", () => {
    const { list, sorted } = waypointsOf(content, "near");
    assert.deepEqual([list.map((w) => w.name), sorted], [["Près", "Loin"], true]);
  });
  test("position inconnue : aucun point de passage mis en avant", () => {
    const vague = { ...content, locations: { here: { kind: "ZONE", map: 5, waypoints: [1, 2] } } };
    assert.equal(waypointsOf(vague, "near").sorted, false);
  });
  test("Bus Magique : recherche par le nom, en français seulement", () => {
    const vague = { ...content, texts: { "objectives.ach-1.title": "L'été & co" } };
    assert.equal(busOf(vague, "ach-1", "fr"), "https://www.lebusmagique.fr/search/site/?q=L'%C3%A9t%C3%A9%20%26%20co");
    assert.equal(busOf(vague, "ach-1", "en"), undefined);
  });
  test("page du wiki : dans la langue voulue, sinon en anglais", () => {
    const link = (wiki?: Record<string, string>) => wikiOf({ ...content, objectives: { "ach-1": { api: 1, ...(wiki ? { wiki } : {}) } } }, "ach-1", "fr");
    assert.deepEqual(link({ en: "A?", fr: "Été b" }), { url: "https://wiki-fr.guildwars2.com/wiki/%C3%89t%C3%A9_b", language: "fr" });
    assert.deepEqual(link({ en: "A? b#C d" }), { url: "https://wiki.guildwars2.com/wiki/A%3F_b#C_d", language: "en" });
    assert.equal(link(), undefined);
  });
  test("cartes", () => assert.deepEqual(maps(content), [{ place: "map:5", name: "Carte" }]));
  test("recherche sans accents ni casse", () => {
    const search = searchIn(content);
    assert.deepEqual([search("OEIL"), search("ete"), search("e"), search("rien")], [["ach-3"], ["ach-4", "ach-3"], [], []]);
  });
  test("progression : inconnue n'est pas zéro", () => {
    const card = (r?: Reading) => cardOf(content, decide(start, r).situation.objectives, "ach-3").progress;
    assert.equal(card(reading()), "0/2");
    assert.equal(cardOf(content, recommend(content.pack, S.factsOf(content, start.saved, undefined), S.contextOf(content, start, NOW)).situation.objectives, "ach-3").progress, "?/2");
  });
  test("raisons en français", () => {
    const { next } = decide(S.toggleFavorite(start, "ach-3"));
    assert.deepEqual(whyTexts(content, next!), ["Fait progresser « Œil d'été vif » (reste 2)"]);
    assert.deepEqual(doubtTexts(content, next!), ["Pas encore de guide : accès et lieu à vérifier", "Lieu précis inconnu"]);
  });
  test("textes : accord, clé ou valeur absente", () => {
    assert.deepEqual([t("refused", { n: 1 }), t("refused", { n: 3 })], ["1 action mise de côté", "3 actions mises de côté"]);
    assert.throws(() => t("absent"));
    assert.throws(() => t("read.at"));
  });
  test("chaque code du moteur a son texte", () => {
    for (const c of ["CHOSEN", "SAME_PLACE", "NEAREST_META.other", "COMPLETES_OBJECTIVES", "ADVANCES_OBJECTIVES", "UNLOCKS_ACTIONS.other"]) assert.ok(`why.${c}` in fr, c);
    for (const c of ["NO_GUIDE", "EVENT_VARIABLE", "LIMIT_UNKNOWN", "SCHEDULE_PROBABLE", "ACCESS_DEDUCED", "PLACE_UNKNOWN"]) assert.ok(`doubt.${c}` in fr, c);
    for (const c of ["ACCESS", "ACCESS_GROUP", "CHARACTER", "NOT_CONFIRMED"]) assert.ok(`ask.${c}` in fr, c);
  });
});

describe("but du joueur", () => {
  test("transmis au moteur en mode Récompenses seulement, gardé avec le compte", () => {
    const s = S.playMode(S.playFor(S.choose(start, "near", "map:5"), "points"), "rewards");
    assert.equal(s.session.chosen, undefined);
    assert.deepEqual(S.contextOf(content, s, NOW).goal, { value: "points", prefer: "NOW" });
    assert.equal(S.contextOf(content, S.playMode(s, "objective"), NOW).goal, undefined);
    assert.deepEqual(S.contextOf(content, S.playFor(s, undefined), NOW).goal, { value: "points", prefer: "NOW" });
    assert.equal(decide(s).next?.state.action, "cat-3");
    assert.equal(S.reconcile(s, reading(), reading({ account: "autre" })).saved.goal, "points");
    assert.equal("goal" in S.playFor(s, undefined).saved, false);
  });
  test("modes (D88) : priorités transmises au moteur", () => {
    const fav = S.toggleFavorite(start, "ach-3");
    assert.deepEqual(S.focusOf(content, fav.saved), ["ach-3"]);
    assert.deepEqual(S.focusOf(content, S.playMode(fav, "rewards").saved), []);
    assert.equal(S.modeOf(start.saved), "objective");
  });
  test("gain affiché", () => {
    const show = (goal: string, now: number, next: number) => worthOf(goal, { now, next }).text.replace(/\s/gu, " ");
    assert.deepEqual([show("points", 10, 25), show("points", 0, 1), show("coins", 2500, 2500), show("coins", 0, 89321), show("coins", 2500, 4335002)],
      ["Rapporte 10 points de succès", "À la clé : 1 point de succès", "Rapporte environ 25 pa", "À la clé : environ 8,9 po", "À la clé : environ 434 po"]);
    assert.deepEqual([worthOf("points", { now: 10, next: 25 }).short, worthOf("points", { now: 0, next: 1 }).short, worthOf("coins", { now: 2500, next: 2500 }).short], ["10", "À la clé : 1", "25"]);
  });
  test("gain total d'un succès : paliers ajoutés, plusieurs succès réunis, or puis argent", () => {
    const paid = { ...content, objectives: { a: { api: 1, values: { points: [1, 4], coins: [0, 89321] } }, b: { api: 2, values: { points: [2], coins: [2500] } }, c: { api: 3 } } };
    const show = (...list: string[]) => gainsOf(paid, list).map((g) => [g.short, g.icon]);
    assert.deepEqual([show("a"), show("b"), show("a", "b"), show("c"), show("inconnu")],
      [[["5", "achievement_points"], ["8,9", "coin_gold"]], [["2", "achievement_points"], ["25", "coin_silver"]], [["7", "achievement_points"], ["9,2", "coin_gold"]], [], []]);
  });
  test("revente : séparée des pièces, et reconnue dans le gain d'une action", () => {
    const item = [{ type: "Item", id: 9 }], coin = [{ type: "Coins", count: 50000 }];
    const paid = {
      ...content, pack: { ...content.pack, actions: { x: action("a"), y: action("b") } },
      objectives: { a: { api: 1, values: { coins: [30000] }, rewards: item }, b: { api: 2, values: { coins: [50000] }, rewards: coin }, c: { api: 3, values: { coins: [80000] }, rewards: [...item, ...coin] } },
    } as unknown as typeof content;
    const show = (...list: string[]) => gainsOf(paid, list).map((g) => [g.short, g.sale]);
    assert.deepEqual([show("a"), show("b"), show("c"), show("a", "b")], [[["3", true]], [["5", false]], [["5", false], ["3", true]], [["5", false], ["3", true]]]);
    assert.deepEqual([resoldBy(paid, "x", 30000), resoldBy(paid, "y", 50000), worthOf("coins", { now: 30000, next: 30000 }, () => true).sale], [true, false, true]);
  });
  test("chaque but a ses textes", () => {
    for (const g of S.GOALS) for (const k of [`goal.${g}`, `goal.none.${g}`]) assert.ok(k in fr, k);
  });
});

describe("codex", () => {
  const entries = entriesOf(content);
  const { objectives } = decide(start, reading({ achievements: [{ id: 3, current: 1, bits: [1] }, { id: 1, done: true }, { id: 5, done: true }] })).situation;
  const ids = (f: Partial<Filter>, favorites: string[] = []) =>
    search(entries, objectives, favorites, { query: "", scope: "all", status: "all", reward: "any", sort: "game", ...f }).map((e) => e.id);

  test("ordre du jeu ; un succès sans catégorie vient en dernier (D80)", () => assert.deepEqual(ids({}), ["ach-4", "ach-3", "ach-1", "ach-5", "ach-2"]));
  test("récompenses : noms, recherche et filtre", () => {
    assert.deepEqual(entries.find((e) => e.id === "ach-3")?.rewards.map((r) => r.name), ["2 × Épée", "Titre : Héros", "Point de maîtrise"]);
    assert.deepEqual([ids({ query: "epee" }), ids({ query: "EPEE", scope: "reward" }), ids({ query: "epee", scope: "name" }), ids({ reward: "Title" }), ids({ reward: "Coins" })], [["ach-3"], ["ach-3"], [], ["ach-3"], []]);
  });
  test("recherche aussi dans le texte du jeu, les éléments et les événements", () => {
    assert.deepEqual([ids({ query: "long" }), ids({ query: "e1" }), ids({ query: "boss" }), ids({ query: "été vif" })], [["ach-3"], ["ach-3"], ["ach-1"], ["ach-3"]]);
  });
  test("états", () => {
    assert.deepEqual([ids({ status: "done" }), ids({ status: "started" }), ids({ status: "todo" }), ids({ status: "favorites" }, ["ach-4"])], [["ach-1", "ach-5"], ["ach-3"], ["ach-4", "ach-3", "ach-2"], ["ach-4"]]);
  });
  test("tris", () => assert.deepEqual([ids({ sort: "nearest" }), ids({ sort: "points" })[0], ids({ sort: "name" })[0], ids({ sort: "coins" })[0]], [["ach-3", "ach-4", "ach-2"], "ach-3", "ach-4", "ach-5"]));
  test("catégorie et arborescence", () => {
    assert.deepEqual([ids({ group: "g" }), ids({ group: "h" })], [["ach-4", "ach-3", "ach-1", "ach-5"], []]);
    assert.deepEqual(ids({ category: "4" }), ["ach-1", "ach-5"]);
    assert.deepEqual(treeOf(content, entries, objectives).map((g) => [g.name, g.done, g.total, g.categories.map((c) => c.name)]), [["Groupe", 2, 4, ["Autre", "Cat"]], ["Hors catégorie", 0, 1, ["Hors catégorie"]]]);
  });
  test("éléments obtenus", () => assert.deepEqual(elementsOf(content, "ach-3", [1], false).map((e) => [e.name, e.done]), [["E0", false], ["E1", true]]));
});
