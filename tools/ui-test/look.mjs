/**
 * Capture d'une seule zone de l'écran : node tools/ui-test/look.mjs ZONE [telephone] [fichier.png]
 * Construit le client, puis affiche le chemin de l'image. Zones : voir ZONES.
 */
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { open, pause } from "./browser.mjs";
import { FAKE, KEY } from "./fake.mjs";

// Zone : onglet, sélecteur (absent : la fenêtre).
const ZONES = {
  ecran: ["À faire"],
  entete: ["À faire", "header"],
  barre: ["À faire", ".bar"],
  menu: ["À faire", "dialog.menu"],
  modes: ["À faire", ".modes"],
  calendrier: ["À faire", ".soon"],
  farm: ["À faire", ".todo .farm"],
  chambre: ["À faire", ".vault-todo"],
  maintenant: ["À faire", ".now"],
  propositions: ["À faire", ".card:has(> .choices)"],
  carte: ["À faire", ".map"],
  evenement: ["À faire", ".now"],
  question: ["À faire", ".ask"],
  favoris: ["À faire", ".card:has(#search)"],
  codex: ["Codex des succès"],
  categories: ["Codex des succès", ".codex nav"],
  filtres: ["Codex des succès", ".filters"],
  festival: ["Codex des succès", ".entries"],
  coffre: ["Chambre forte"],
  journal: ["Journal"],
  horaires: ["Horaires", ".card.timers"],
  cle: [undefined, ".card:has(#key)"],
};
const [zone, ...rest] = process.argv.slice(2);
if (!Object.hasOwn(ZONES, zone ?? "")) {
  console.error(`zones : ${Object.keys(ZONES).join(", ")}`);
  process.exit(2);
}
const [tab, selector] = ZONES[zone];
const file = rest.find((x) => x.endsWith(".png")) ?? join(tmpdir(), `look-${zone}.png`);
const client = fileURLToPath(new URL("../../client/", import.meta.url));
execFileSync("npm", ["run", "-s", "build"], { cwd: client, stdio: ["ignore", "ignore", "inherit"] });

const b = await open(join(client, "dist/"), FAKE);
try {
  await b.size(...(rest.includes("telephone") ? [390, 844] : [1300, 950]));
  await b.load();
  await b.until(`document.querySelector("#key")`);
  if (tab) {
    await b.fill("#key", KEY);
    await b.click("Enregistrer");
    await b.until(`document.querySelector(".now") && !document.querySelector(".read button").disabled`);
    await b.click("Compris");
    await b.click(tab);
    // La première action du faux compte n'a pas de lieu : ce favori, ses accès acceptés, amène un événement et sa carte.
    if (zone === "carte" || zone === "evenement") {
      await b.fill("#search", "hablion");
      await pause(300);
      await b.click("Ajouter Vengeance d'Hablion aux favoris");
      for (let i = 0; i < 12 && !(await b.run(`return Boolean(document.querySelector(".map"))`)); i++) {
        await pause(250);
        const answer = await b.run(`return document.querySelector(".ask") && (document.querySelector(".ask input") ? "Tout" : "Oui")`);
        if (answer) await b.click(answer);
      }
      await b.until(`document.querySelector(".map")`);
      await b.run(`document.querySelector(".map").scrollIntoView()`);
      await pause(2500);
    }
    // Le menu porte les festivals et les mises à jour.
    if (zone === "menu") await b.run(`document.querySelector(".bar .open").click()`);
    if (zone === "farm") await b.click("Farm");
    // Succès d'un festival désactivé (D83).
    if (zone === "festival") await b.fill("#codex-search", "halloween");
    await pause(800);
  }
  if (selector && !(await b.run(`return Boolean(document.querySelector(${JSON.stringify(selector)}))`))) throw new Error(`zone « ${zone} » absente de l'écran avec le faux compte`);
  await b.shot(file, selector);
  console.log(file);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await b.close();
}
