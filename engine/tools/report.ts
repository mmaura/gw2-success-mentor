/**
 * Bilan d'un compte, en local : node tools/report.ts <pack.json> <account-achievements.json> <objectif> [AAAA-MM-JJTHH:MM UTC]
 * Affiche seulement ; n'écrit rien et ne fait aucune requête.
 */
import { readFileSync, statSync } from "node:fs";
import { asPack, situation, type Facts } from "../src/index.ts";

interface Row { id: number; current?: number; done?: boolean; bits?: number[] }

const [packPath, accountPath, goal, when] = process.argv.slice(2);
if (!packPath || !accountPath || !goal) throw new Error("usage : report.ts <pack.json> <account-achievements.json> <objectif> [heure UTC]");
const raw = JSON.parse(readFileSync(packPath, "utf8"));
const rows = new Map((JSON.parse(readFileSync(accountPath, "utf8")) as Row[]).map((r) => [r.id, r]));
const pack = asPack(raw);
const title = (key: string): string => raw.texts.fr[`${key}.title`] ?? key;

const progress: NonNullable<Facts["reading"]>["progress"] = {};
for (const [id, o] of Object.entries(raw.objectives as Record<string, { api: number }>)) {
  const r = rows.get(o.api);
  if (r) progress[id] = { current: r.current ?? 0, done: r.done ?? false, elements: r.bits ?? [] };
}
const now = when ? Date.parse(`${when}Z`) : Date.now();
const s = situation(pack, { reading: { at: statSync(accountPath).mtimeMs, progress }, accesses: [], executions: [] }, { now, active: [goal] });

const count = <T>(items: T[], key: (x: T) => string): Map<string, number> => {
  const out = new Map<string, number>();
  for (const x of items) out.set(key(x), (out.get(key(x)) ?? 0) + 1);
  return new Map([...out].sort((a, b) => b[1] - a[1]));
};
console.log(`\n${title(`objectives.${goal}`)} — ${new Date(now).toISOString().slice(0, 16)} UTC\n`);
for (const id of [goal, ...(pack.objectives[goal]?.members ?? [])]) {
  const o = s.objectives.get(id)!;
  console.log(`  ${`${o.current ?? "?"}/${o.target}`.padStart(6)}  ${o.knowledge === "KNOWN" ? "" : `[${o.knowledge}] `}${title(`objectives.${id}`)}`);
}
console.log(`\n${s.actions.length} actions utiles :`, Object.fromEntries(count(s.actions, (a) => a.class)));
console.log("Raisons :", Object.fromEntries(count(s.actions.flatMap((a) => a.reasons), (r) => r.code)));
console.log("Accès déduits :", [...s.accesses].filter(([, a]) => a.deduced).length, "sur", s.accesses.size);
console.log("\nPrêtes (extrait) :");
for (const a of s.actions.filter((x) => x.class === "READY").slice(0, 8)) console.log(`  - ${title(`actions.${a.action}`)}  ${a.gains.map((g) => `reste ${g.remaining ?? "?"}`).join(", ")}`);
