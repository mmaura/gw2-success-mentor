/**
 * Bilan d'un compte, en local : node tools/report.ts <favoris, séparés par des virgules, ou -> [AAAA-MM-JJTHH:MM UTC] [lieu, ex. map:1343] [personnage : 0, 1…] [but : points ou coins]
 * Propose parmi tous les succès du jeu, les favoris d'abord. Lit `dist/` et `samples/account/` ; affiche seulement, n'écrit rien et ne fait aucune requête.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { asPack, merge, recommend, type ActionState, type Facts, type Proposal, type Reason, type Why, type WhyNot } from "../src/index.ts";

interface Row { id: number; current?: number; done?: boolean; bits?: number[] }

const [stars, when, place, who = "0", goal] = process.argv.slice(2);
if (!stars) throw new Error("usage : report.ts <favoris ou -> [heure UTC] [lieu] [personnage]");
const ROOT = new URL("../../", import.meta.url);
const json = (path: string) => JSON.parse(readFileSync(new URL(path, ROOT), "utf8"));
const guide = json("dist/packs/seasons-of-the-dragons.json");
const catalogue = json("dist/catalogue/data.json");
const raw = { objectives: { ...catalogue.objectives, ...guide.objectives }, actions: guide.actions };
const pack = merge([asPack(guide), asPack(catalogue)]);
const texts = { ...json("dist/catalogue/fr.json"), ...guide.texts.fr };
const title = (key: string): string => texts[`${key}.title`] ?? key;
const favorites = stars === "-" ? [] : stars.split(",");
// Les succès historiques, de festival ou périodiques ne sont proposés que s'ils sont favoris.
const active = Object.entries(catalogue.objectives as Record<string, { dormant?: boolean }>).filter(([, o]) => !o.dormant).map(([id]) => id);

const ACCOUNT = "samples/account/achievements.json";
const rows = new Map((json(ACCOUNT) as Row[]).map((r) => [r.id, r]));
const progress: NonNullable<Facts["reading"]>["progress"] = {};
for (const [id, o] of Object.entries(raw.objectives as Record<string, { api: number }>)) {
  const r = rows.get(o.api);
  if (r) progress[id] = { current: r.current ?? 0, done: r.done ?? false, elements: r.bits ?? [] };
}
const read = statSync(new URL(ACCOUNT, ROOT)).mtimeMs;
const QUESTS = `samples/account/characters/${who}-quests.json`;
const listed = new Set<number>(existsSync(new URL(QUESTS, ROOT)) ? json(QUESTS) : []);
const executions: Facts["executions"] = Object.entries(raw.actions as Record<string, { quest?: number }>)
  .filter(([, a]) => a.quest !== undefined && listed.has(a.quest))
  .map(([action]) => ({ action, state: "COMPLETED", at: read, observed: true, character: who }));

const now = when ? Date.parse(`${when}Z`) : Date.now();
const start = performance.now();
const r = recommend(pack, { reading: { at: read, progress }, accesses: [], executions }, { now, active, favorites, character: who, ...(place ? { place } : {}), ...(goal ? { goal: { value: goal, prefer: goal === "coins" ? "MOST" as const : "NOW" as const } } : {}) });
const s = r.situation;
const spent = Math.round(performance.now() - start);

const hour = (t: number | null): string => (t === null ? "?" : `${new Date(t).toISOString().slice(11, 16)} UTC`);
const where = (p: string): string => title(p.replace(/^(map|objective):/, (_, k) => `${k}s.`));
function say(x: Why | WhyNot | Reason | { code: "PLACE_UNKNOWN" }): string {
  switch (x.code) {
    case "FOR_FAVORITES": return `★ ${x.objectives.map((o) => title(`objectives.${o}`)).join(", ")}`;
    case "FOR_GOAL": return `${x.value} : ${x.worth.now} tout de suite, ${x.worth.next} à la clé`;
    case "IN_PASSING": return `en passant : ${x.objectives.map((o) => title(`objectives.${o}`)).join(", ")}`;
    case "NOT_GOAL": return "ne sert pas le but";
    case "NOT_FAVORITE": return "pas un favori";
    case "NO_GUIDE": return "pas encore de guide : accès et lieu à vérifier";
    case "CHOSEN": return "choisie par toi";
    case "SAME_PLACE": return "tu es déjà sur place";
    case "EVENT_OPEN": return `événement en cours jusqu'à ${hour(x.until)}`;
    case "EVENT_SOON": return `l'événement ouvre à ${hour(x.from)}`;
    case "NEAREST_META": return `fait avancer « ${title(`objectives.${x.objective}`)} », à ${x.left ?? "?"} étape(s) de la fin`;
    case "COMPLETES_OBJECTIVES": return `achève ${x.objectives.map((o) => `« ${title(`objectives.${o}`)} »`).join(" et ")}`;
    case "ADVANCES_OBJECTIVES": return `fait progresser ${x.gains.map((g) => `« ${title(`objectives.${g.objective}`)} » (reste ${g.remaining ?? "?"})`).join(" et ")}`;
    case "UNLOCKS_ACTIONS": return `prépare ${x.count} autre(s) action(s)`;
    case "BEFORE_RESET": return `plus que ${x.chances} occasion(s) avant la remise de ${hour(x.until)}`;
    case "EVENT_VARIABLE": return "événement sans horaire connu : à vérifier sur place";
    case "LIMIT_UNKNOWN": return "peut-être déjà fait aujourd'hui";
    case "OFFER_UNKNOWN": return "programme du jour inconnu";
    case "FESTIVAL_UNKNOWN": return "festival peut-être fermé : dates du wiki sans heure";
    case "SCHEDULE_PROBABLE": return "horaire probable, non vérifié en jeu";
    case "ACCESS_DEDUCED": return `accès déduit de ta progression : ${title(`unlocks.${x.unlock}`)}`;
    case "PLACE_UNKNOWN": return "lieu précis inconnu";
    case "ACCESS_UNKNOWN": return `accès à confirmer : ${title(`unlocks.${x.unlock}`)}`;
    case "ACCESS_MISSING": return `accès manquant : ${title(`unlocks.${x.unlock}`)}`;
    case "OBJECTIVE_REQUIRED": return `il faut d'abord « ${title(`objectives.${x.objective}`)} »`;
    case "OBJECTIVE_UNKNOWN": return `progression inconnue : « ${title(`objectives.${x.objective}`)} »`;
    case "EVENT_CLOSED": return `événement fermé jusqu'à ${hour(x.until)}`;
    case "LIMIT_REACHED": return `déjà fait, de nouveau possible à ${hour(x.until)}`;
    case "NOT_OFFERED": return `pas au programme, jusqu'à ${hour(x.until)}`;
    case "FESTIVAL_CLOSED": return x.until === null ? "festival fermé" : `festival fermé, ouvre vers ${hour(x.until)}`;
    case "AWAITING_CONFIRMATION": return "en attente de confirmation par l'API";
    case "REFUSED": return "refusée";
    case "OTHER_PLACE": return `dans un autre lieu : ${where(x.place)}`;
    case "RANKED_AFTER": return `derrière (${x.criterion})`;
  }
}
const count = <T>(items: T[], key: (x: T) => string): Record<string, number> => {
  const out = new Map<string, number>();
  for (const x of items) out.set(key(x), (out.get(key(x)) ?? 0) + 1);
  return Object.fromEntries([...out].sort((a, b) => b[1] - a[1]));
};
/** Sans guide : le nom du succès et ce qui manque, plutôt que le texte entier du jeu. */
function label(a: ActionState): string {
  if (pack.actions[a.action]?.guide !== false) return title(`actions.${a.action}`);
  return a.gains.map((g) => {
    const missing = (g.elements ?? []).map((e) => title(`elements.${g.objective}.${e}`));
    const more = missing.length > 4 ? ` et ${missing.length - 4} autres` : "";
    return `${title(`objectives.${g.objective}`)}${missing.length ? ` : ${missing.slice(0, 4).join(", ")}${more}` : ""}`;
  }).join(" ; ");
}
function show(heading: string, p: Proposal): void {
  console.log(`\n${heading} : ${label(p.state)}  [${where(p.place)}]`);
  for (const x of p.why) console.log(`  + ${say(x)}`);
  for (const x of p.reserves) console.log(`  ? ${say(x)}`);
}

console.log(`${new Date(now).toISOString().slice(0, 16)} UTC`);
for (const id of favorites.flatMap((f) => [f, ...(pack.objectives[f]?.members ?? [])])) {
  const o = s.objectives.get(id)!;
  console.log(`  ${`${o.current ?? "?"}/${o.target}`.padStart(6)}  ${o.knowledge === "KNOWN" ? "" : `[${o.knowledge}] `}${title(`objectives.${id}`)}`);
}
console.log(`\n${s.actions.length} actions utiles (calcul : ${spent} ms) :`, count(s.actions, (a) => a.class));
console.log("Accès déduits :", [...s.accesses].filter(([, a]) => a.deduced).length, "sur", s.accesses.size);

if (r.next) show("PROCHAINE ACTION", r.next);
else console.log("\nAucune action possible.", r.upcoming ? `Prochaine : ${title(`actions.${r.upcoming.action}`)} à ${hour(r.upcoming.from)}` : "");
for (const a of r.nearby.slice(0, 5)) console.log(`  au même endroit : ${label(a)}`);
for (const p of r.alternatives) show("Sinon", p);
const q = r.question;
if (q) console.log("\nQUESTION :", q.kind === "ACCESS" ? `${title(`unlocks.${q.unlock}`)} ?` : q.kind === "ACCESS_GROUP" ? `${title(`unlocks.${q.group}`)} : ${q.unlocks.map((u) => title(`unlocks.${u}`)).join(" ; ")} ?` : q.kind);
console.log("\nPourquoi pas les autres :", count(r.discarded, (d) => d.reasons[0]?.code ?? "?"));
for (const code of ["NOT_FAVORITE", "RANKED_AFTER", "OTHER_PLACE", "EVENT_CLOSED", "OBJECTIVE_REQUIRED", "ACCESS_UNKNOWN"]) {
  const d = r.discarded.find((x) => x.reasons[0]?.code === code);
  if (d) console.log(`  - ${title(`actions.${d.action}`)} : ${d.reasons.map(say).join(" ; ")}`);
}
