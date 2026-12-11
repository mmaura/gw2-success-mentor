/**
 * Bilan d'un compte, en local : node tools/report.ts <objectif> [AAAA-MM-JJTHH:MM UTC] [lieu, ex. map:1343] [personnage : 0, 1…]
 * Lit `dist/` et `samples/account/` ; affiche seulement, n'écrit rien et ne fait aucune requête.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { asPack, recommend, type Facts, type Proposal, type Reason, type Why, type WhyNot } from "../src/index.ts";

interface Row { id: number; current?: number; done?: boolean; bits?: number[] }

const [goal, when, place, who = "0"] = process.argv.slice(2);
if (!goal) throw new Error("usage : report.ts <objectif> [heure UTC] [lieu] [personnage]");
const ROOT = new URL("../../", import.meta.url);
const json = (path: string) => JSON.parse(readFileSync(new URL(path, ROOT), "utf8"));
const raw = json("dist/packs/seasons-of-the-dragons.json");
const pack = asPack(raw);
const title = (key: string): string => raw.texts.fr[`${key}.title`] ?? key;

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
const r = recommend(pack, { reading: { at: read, progress }, accesses: [], executions }, { now, active: [goal], character: who, ...(place ? { place } : {}) });
const s = r.situation;

const hour = (t: number | null): string => (t === null ? "?" : `${new Date(t).toISOString().slice(11, 16)} UTC`);
const where = (p: string): string => title(p.replace(/^(map|objective):/, (_, k) => `${k}s.`));
function say(x: Why | WhyNot | Reason | { code: "PLACE_UNKNOWN" }): string {
  switch (x.code) {
    case "SAME_PLACE": return "tu es déjà sur place";
    case "EVENT_OPEN": return `événement en cours jusqu'à ${hour(x.until)}`;
    case "EVENT_SOON": return `l'événement ouvre à ${hour(x.from)}`;
    case "NEAREST_META": return `fait avancer « ${title(`objectives.${x.objective}`)} », à ${x.left ?? "?"} succès de la fin`;
    case "COMPLETES_OBJECTIVES": return `achève ${x.objectives.map((o) => `« ${title(`objectives.${o}`)} »`).join(" et ")}`;
    case "ADVANCES_OBJECTIVES": return `fait progresser ${x.gains.map((g) => `« ${title(`objectives.${g.objective}`)} » (reste ${g.remaining ?? "?"})`).join(" et ")}`;
    case "UNLOCKS_ACTIONS": return `prépare ${x.count} autre(s) action(s)`;
    case "EVENT_VARIABLE": return "événement sans horaire connu : à vérifier sur place";
    case "LIMIT_UNKNOWN": return "peut-être déjà fait aujourd'hui";
    case "SCHEDULE_PROBABLE": return "horaire probable, non vérifié en jeu";
    case "ACCESS_DEDUCED": return `accès déduit de ta progression : ${title(`unlocks.${x.unlock}`)}`;
    case "PLACE_UNKNOWN": return "lieu précis inconnu";
    case "ACCESS_UNKNOWN": return `accès à confirmer : ${title(`unlocks.${x.unlock}`)}`;
    case "ACCESS_MISSING": return `accès manquant : ${title(`unlocks.${x.unlock}`)}`;
    case "OBJECTIVE_REQUIRED": return `il faut d'abord « ${title(`objectives.${x.objective}`)} »`;
    case "OBJECTIVE_UNKNOWN": return `progression inconnue : « ${title(`objectives.${x.objective}`)} »`;
    case "EVENT_CLOSED": return `événement fermé jusqu'à ${hour(x.until)}`;
    case "LIMIT_REACHED": return `déjà fait, de nouveau possible à ${hour(x.until)}`;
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
function show(label: string, p: Proposal): void {
  console.log(`\n${label} : ${title(`actions.${p.state.action}`)}  [${where(p.place)}]`);
  for (const x of p.why) console.log(`  + ${say(x)}`);
  for (const x of p.reserves) console.log(`  ? ${say(x)}`);
}

console.log(`${title(`objectives.${goal}`)} — ${new Date(now).toISOString().slice(0, 16)} UTC`);
for (const id of [goal, ...(pack.objectives[goal]?.members ?? [])]) {
  const o = s.objectives.get(id)!;
  console.log(`  ${`${o.current ?? "?"}/${o.target}`.padStart(6)}  ${o.knowledge === "KNOWN" ? "" : `[${o.knowledge}] `}${title(`objectives.${id}`)}`);
}
console.log(`\n${s.actions.length} actions utiles :`, count(s.actions, (a) => a.class));
console.log("Accès déduits :", [...s.accesses].filter(([, a]) => a.deduced).length, "sur", s.accesses.size);

if (r.next) show("PROCHAINE ACTION", r.next);
else console.log("\nAucune action possible.", r.upcoming ? `Prochaine : ${title(`actions.${r.upcoming.action}`)} à ${hour(r.upcoming.from)}` : "");
for (const a of r.nearby.slice(0, 5)) console.log(`  au même endroit : ${title(`actions.${a.action}`)}`);
for (const p of r.alternatives) show("Sinon", p);
const q = r.question;
if (q) console.log("\nQUESTION :", q.kind === "ACCESS" ? `${title(`unlocks.${q.unlock}`)} ?` : q.kind === "ACCESS_GROUP" ? `${title(`unlocks.${q.group}`)} : ${q.unlocks.map((u) => title(`unlocks.${u}`)).join(" ; ")} ?` : q.kind);
console.log("\nPourquoi pas les autres :", count(r.discarded, (d) => d.reasons[0]?.code ?? "?"));
for (const code of ["RANKED_AFTER", "OTHER_PLACE", "EVENT_CLOSED", "OBJECTIVE_REQUIRED", "ACCESS_UNKNOWN"]) {
  const d = r.discarded.find((x) => x.reasons[0]?.code === code);
  if (d) console.log(`  - ${title(`actions.${d.action}`)} : ${d.reasons.map(say).join(" ; ")}`);
}
