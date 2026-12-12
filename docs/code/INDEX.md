# Code — aiguillage

Trouver la tâche, lire **une** fiche, puis seulement le passage utile. Règles de travail : `AGENTS.md`, « Travailler sur le code ».

| Je veux modifier… | Fiche | Commencer par | Tests |
|---|---|---|---|
| L'ordre des propositions, les alternatives | `engine.md` | `engine/src/choice.ts` | `choice.test.ts` |
| Ce qui rend une action possible, la priorité des favoris | `engine.md` | `engine/src/actions.ts` | `state.test.ts`, `choice.test.ts` |
| Les accès déduits, les questions | `engine.md` | `accesses.ts`, `question.ts` | `choice.test.ts` |
| L'achèvement d'un succès ou d'un méta-succès | `engine.md` | `objectives.ts`, `logic.ts` | `state.test.ts` |
| Les horaires d'événement | `engine.md` | `schedule.ts` | `state.test.ts` |
| **L'apparence** (couleurs, tailles, disposition) | `look.md` | `ui/style.css`, une section | — |
| L'écran « À faire » | `client.md` | `ui/Now.svelte`, `app/view.ts` | `client/test/state.test.ts` |
| La carte | `client.md` | `app/map.ts`, `ui/MapView.svelte` | `client/test/map.test.ts` |
| Le codex | `client.md` | `app/codex.ts`, `ui/Codex.svelte` | idem |
| Le journal des changements | `client.md` | `app/journal.ts` | `client/test/journal.test.ts` |
| Un geste du joueur | `client.md` | `app/state.ts` | idem |
| La clé, la lecture du compte | `client.md` | `api/gw2.ts`, `app/app.svelte.ts` | `client/test/gw2.test.ts` |
| Le but du joueur (points, or) | `engine.md` | `goal.ts`, `ui/Goal.svelte` | `goal.test.ts` |
| Un texte affiché | `client.md` | `i18n/fr.json` | idem |
| Un nom ou une suite d'événement | `builder.md` | `events.py` | `test_builder.py` |
| Les données de tous les succès | `builder.md` | `catalogue.py` | `test_builder.py` |
| Le contenu du guide *Saisons des dragons* | `builder.md` | `generate.py`, `packs/` | `test_builder.py` |
| Un champ échangé entre les parties | `data.md` | — | les trois |

## Commandes
| Besoin | Commande (depuis la racine) |
|---|---|
| Tout contrôler | `tools/check.sh` ; une partie : `engine`, `client`, `builder`, `index` |
| Essayer dans Firefox (faux compte) | `tools/check.sh ui` ; captures : `node tools/ui-test/run.mjs DOSSIER` |
| Voir une zone de l'écran | `node tools/ui-test/look.mjs ZONE [telephone]` |
| Publier le site (accord requis) | `tools/publish.sh` contrôle et construit ; `--push` envoie |
| Fonctions d'un fichier | `tools/code-index.py list FICHIER` |
| Lire une fonction | `tools/code-index.py show FICHIER NOM…` |
| Recompiler les données | `cd builder && python3 -m progression_builder.compile --offline` |
| Relever les prix du jour | `cd builder && python3 -m progression_builder.compile --prices` |
| Bilan du moteur | `node engine/tools/report.ts ach-5790 2026-12-11T20:00 map:1343` |
