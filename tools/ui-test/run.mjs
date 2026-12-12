/**
 * Essai de l'application construite, dans Firefox, avec un faux compte : node tools/ui-test/run.mjs [dossier des captures]
 * Ne contacte jamais l'API avec une vraie clé. Affiche une ligne par essai manqué, puis un total.
 */
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { open, pause } from "./browser.mjs";
import { FAKE, KEY } from "./fake.mjs";

const shots = process.argv[2];
const root = fileURLToPath(new URL("../../client/dist/", import.meta.url));
if (!existsSync(`${root}index.html`)) throw new Error("client/dist absent : npm run build dans client/");

const b = await open(root, FAKE);
let passed = 0, failed = 0;
const expect = (name, ok, seen = "") => {
  if (ok) passed++;
  else {
    failed++;
    console.log(`manqué : ${name}${seen === "" ? "" : ` — vu : ${String(seen).slice(0, 300)}`}`);
  }
};
const shot = (name) => (shots ? b.shot(`${shots}/${name}.png`) : undefined);
const star = async (query, name) => {
  await b.fill("#search", query);
  await pause(300);
  await b.click(`Ajouter ${name} aux favoris`);
  await b.fill("#search", "");
  await pause(200);
};

try {
  await b.size(1300, 950);
  await b.load();
  await b.until(`document.querySelector("form")`);
  await b.fill("#key", "bonjour");
  await b.click("Enregistrer");
  await b.until(`document.querySelector("[role=alert]")`);
  expect("une clé mal formée est refusée sans appel", (await b.run("return calls.length")) === 0);
  await b.fill("#key", KEY);
  await b.click("Enregistrer");
  await b.until(`document.querySelector(".now")`);
  await b.until(`!document.querySelector(".read button").disabled`);
  expect("droits en trop signalés, sauf wallet demandé", (await b.text("main")).includes("inventories") && !(await b.text(".notice")).includes("wallet"));
  await b.click("Compris");

  expect("modes : toujours visibles, Objectif par défaut", (await b.run(`return document.querySelector('.modes [aria-pressed="true"]')?.textContent`)) === "Objectif");
  expect("lecture : état dans la barre", /^↻ Lu /.test((await b.text("button.reading")).trim()), await b.text("button.reading"));
  await b.click("Routine");
  await pause(300);
  expect("mode Routine : la proposition sert la routine", (await b.text(".now")).includes("Routine :"), await b.text(".now"));
  await b.click("Farm");
  await pause(300);
  expect("mode Farm : activités des trois heures dans « À faire »", (await b.run(`return document.querySelectorAll(".todo .farm li").length`)) > 3 && (await b.run(`return document.querySelector(".todo .farm h2")?.textContent`)) === "À farmer dans les trois heures", await b.text(".todo"));
  await b.click("Récompenses");
  await b.click("Points de succès");
  await pause(300);
  expect("but : points, gain affiché", /(Rapporte|À la clé) ?:? \d+ points? de succès/.test(await b.run(`return document.querySelector(".now .gold .worth")?.title ?? ""`)), await b.text(".now"));
  expect("but : points, icône officielle", await b.run(`return Boolean(document.querySelector(".now .gold .worth img")?.src.includes("/866106."))`));
  await shot("but");
  await b.click("Or");
  await pause(300);
  expect("but : or, gain et date des prix", (await b.run(`return [...document.querySelectorAll(".now .gold .worth")].some((x) => x.title.includes("environ") && x.querySelector("img"))`)) && (await b.text(".goal")).includes("Prix de l'hôtel des ventes relevés le"), await b.text("main"));
  await b.load();
  await b.until(`document.querySelector(".now")`);
  expect("but gardé après rechargement", (await b.run(`return document.querySelector('.goal [aria-pressed="true"]').textContent`)) === "Or");
  await b.until(`!document.querySelector(".read button").disabled`);
  await b.click("Objectif");
  await pause(300);
  expect("menu : date du compte et des données", await b.run(`const u = document.querySelector(".updates").textContent; return u.includes("Lu à") && u.includes("Mises à jour le")`), await b.run(`return document.querySelector(".updates").textContent`));
  await b.click("Recharger les données");
  await b.until(`!document.querySelector(".fetch button").disabled`);
  expect("données publiées rechargées sans erreur", (await b.text("[role=alert]")) === "", await b.text("[role=alert]"));
  expect("dans l'heure : zone affichée", await b.run(`return Boolean(document.querySelector(".zones .soon h2"))`));
  expect("à faire : objectifs de la chambre forte", (await b.text(".vault-todo")).replace(/\u00a0/g, " ").includes("Terminer 3 événements"), await b.text(".vault-todo"));
  expect("icônes : légende au survol", await b.run(`return [...document.querySelectorAll(".zones img")].every((x) => x.closest("[title]"))`), await b.run(`return [...document.querySelectorAll(".zones img")].filter((x) => !x.closest("[title]")).map((x) => x.src).join(" ")`));

  await star("gobeurs", "Collectionneur de gobeurs et d'échanges");
  let now = await b.text(".now");
  expect("le favori devient la prochaine action", now.includes("Collectionneur de gobeurs et d'échanges") && now.includes("Pour ton favori"), now);
  expect("sans guide : signalé", now.includes("Pas encore de guide"), now);

  await b.fill("header label:nth-of-type(1) select", "Alpha");
  await b.until(`calls.some((c) => c.endsWith("/characters/Alpha/quests"))`);
  await b.click("Retirer Collectionneur de gobeurs et d'échanges des favoris");
  await star("hablion", "Vengeance d'Hablion");
  // Accepter les accès demandés jusqu'à ce que l'événement soit proposé.
  for (let i = 0; i < 12 && !(await b.text(".now")).includes("Vengeance d'Hablion"); i++) {
    const answer = await b.run(`return document.querySelector(".ask") && (document.querySelector(".ask input") ? "Tout" : "Oui")`);
    if (!answer) break;
    await b.click(answer);
    await pause(250);
  }
  now = await b.text(".now");
  expect("événement : nom officiel et suite", now.includes("Vaincre l'esprit du justicier Hablion") && now.includes("Cet événement fait partie d'une suite"), now);
  expect("guide sur le wiki", (await b.run(`return document.querySelector('.now a[href*="guildwars2.com/wiki/"]')?.rel`)) === "noopener noreferrer");
  expect("succès parent", now.includes("Fait partie de"), now);
  expect("guide du Bus Magique", (await b.run(`return document.querySelector('.now a[href*="lebusmagique.fr/search"]')?.rel`)) === "noopener noreferrer");
  await b.run(`document.querySelector(".map").scrollIntoView({ block: "center" })`);
  await pause(2500);
  const tiles = await b.run(`const all = performance.getEntriesByType("resource").filter((x) => x.name.includes("tiles.guildwars2.com")); return all.length`);
  expect("carte : tuiles demandées", tiles > 0, tiles);
  await shot("maintenant");
  await b.run("scrollTo(0, 0)");
  await shot("liens");
  await b.click("Agrandir la carte");
  await pause(2500);
  expect("carte : agrandie", await b.run(`const r = document.querySelector(".map").getBoundingClientRect(); return r.width === document.documentElement.clientWidth && r.height === innerHeight`));
  await shot("carte");
  const place = `document.querySelector(".pin circle").getAttribute("cx")`;
  const before = await b.run(`return ${place}`);
  await b.click("Zoomer");
  await pause(100);
  expect("carte : zoom", (await b.run(`return ${place}`)) !== before);
  await b.run(`window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))`);
  await pause(100);
  expect("carte : Échap la réduit", await b.run(`return !document.querySelector(".map.full")`));

  await b.click("C'est fait");
  await pause(300);
  expect("« C'est fait » masque l'action", !(await b.text(".now h1")).includes("Hablion"));
  await b.click("Annuler");
  await pause(300);
  expect("« Annuler » la rend", (await b.text(".now h1")).includes("Hablion"), await b.text(".now h1"));
  await b.click("Pas maintenant");
  await pause(300);
  expect("« Pas maintenant » l'écarte", (await b.text(".now")).includes("mise de côté"));
  await b.click("Tout reproposer");

  await b.run(`localStorage.down = "1"`);
  await b.click("Relire mon compte");
  await b.until(`document.querySelector("[role=alert]")`);
  expect("panne : la dernière lecture reste", (await b.text("[role=alert]")).includes("ne répond pas") && (await b.text(".now")) !== "");
  expect("panne : nouvel essai annoncé", (await b.text("[role=alert]")).includes("dans 15 s"), await b.text("[role=alert]"));
  await b.run(`delete localStorage.down`);
  await pause(16000);
  expect("panne : relue d'elle-même", (await b.text("[role=alert]")) === "", await b.text("[role=alert]"));
  await b.load();
  await b.until(`document.querySelector(".now")`);
  expect("rechargée : clé et favoris gardés", (await b.text(".stars")).includes("Hablion"));

  await b.click("Codex des succès");
  await b.until(`document.querySelector(".entries li")`);
  for (const [query, scope, name] of [["gobe-déchets", "reward", "Collectionneur de gobeurs"], ["mawdrey", "all", "Collectionneur de gobeurs"], ["hablion", "name", "Vengeance d'Hablion"]]) {
    await b.fill("#codex-search", query);
    await b.fill(".filters label:nth-of-type(2) select", scope);
    await pause(400);
    expect(`codex : « ${query} » dans ${scope}`, (await b.text(".entries")).includes(name), await b.text(".entries"));
  }
  await b.fill("#codex-search", "gobeurs");
  await b.fill(".filters label:nth-of-type(2) select", "all");
  await pause(400);
  await b.run(`document.querySelector(".name").click()`);
  await pause(1500);
  expect("codex : éléments obtenus", (await b.text(".more")).includes("obtenu"));
  const broken = await b.run(`return [...document.images].filter((x) => x.complete && !x.naturalWidth).length`);
  expect("icônes toutes lisibles", broken === 0, broken);
  await shot("codex");

  await b.fill("#codex-search", "");
  await b.run(`document.querySelector(".codex summary").click()`);
  await b.fill(".filters label:nth-of-type(5) select", "coins");
  await pause(800);
  expect("codex : groupe entier, trié par or", await b.run(`const d=document.querySelector(".codex details");const n=d.querySelector("summary .quiet").textContent.split("/")[1];return d.open && document.querySelector(".codex [role=status]").textContent.replace(/\\D/g,"").startsWith(n)`), await b.text(".codex [role=status]"));
  await shot("codex-groupe");
  await b.click("Toutes les catégories");
  await b.fill(".filters label:nth-of-type(5) select", "game");

  await b.fill("#codex-search", "Pourparlers difficiles");
  await pause(1500);
  expect("codex : icône de chronique", await b.run(`return [...document.querySelectorAll(".entries > li")].some((x) => x.textContent.includes("Retour dans") && x.querySelector(".story img")?.naturalWidth > 0)`), await b.text(".entries"));
  await shot("chronique");

  await b.run(`window.grown = 5`);
  await b.click("Relire mon compte");
  await b.until(`!document.querySelector(".read button").disabled`);
  await b.click("Journal");
  await b.until(`document.querySelector(".entry")`);
  const journal = await b.text("main");
  expect("journal : progression constatée", journal.includes("3 → 5") && journal.includes("Collectionneur de gobeurs"), journal);
  await shot("journal");
  await b.click("Chambre forte");
  await b.until(`document.querySelector("#vault")`);
  // Le texte du jeu contient des espaces insécables.
  const vault = (await b.text("main")).replace(/\u00a0/g, " ");
  expect("chambre forte : objectifs, état, solde", vault.includes("Terminer 3 événements") && vault.includes("1/3") && vault.includes("à réclamer") && vault.includes("Solde"), vault);
  expect("chambre forte : icône des Acclamations", await b.run(`return Boolean(document.querySelector("#vault ~ * .worth img, .card .worth img"))`));
  await shot("coffre");
  await b.click("Codex des succès");
  await b.until(`document.querySelector(".entries li")`);

  await b.size(390, 844);
  await pause(300);
  expect("téléphone : rien ne dépasse", (await b.run("return document.documentElement.scrollWidth <= innerWidth")));
  await shot("telephone");
  await b.click("À faire");
  await pause(300);
  expect("téléphone : « Dans l'heure » au-dessus de « À faire », rien ne dépasse", await b.run(`return document.querySelector(".soon").getBoundingClientRect().top < document.querySelector(".todo").getBoundingClientRect().top && document.documentElement.scrollWidth <= innerWidth`));
  await shot("telephone-a-faire");
  expect("aucune erreur de script", b.errors.length === 0, b.errors.join(" ; "));

  await b.click("Oublier ma clé");
  await b.until(`document.querySelector("form")`);
  const kept = await b.run(`return await new Promise((ok) => { const r = indexedDB.open("gw2-success-mentor"); r.onsuccess = () => { const k = r.result.transaction("values").objectStore("values").getAllKeys(); k.onsuccess = () => ok(k.result.join()); }; })`);
  expect("clé et jeton effacés", !/key|token/.test(kept), kept);
} catch (error) {
  failed++;
  console.log(`interrompu : ${error.message}\n${(await b.text("main").catch(() => "")).slice(0, 400)}`);
} finally {
  await b.close();
}
console.log(`essais : ${passed} réussis, ${failed} manqués`);
process.exit(failed ? 1 : 0);
