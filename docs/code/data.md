# Code — données produites (`dist/`)

Produites par le générateur, lues par le moteur et l'application. Ne jamais afficher ces fichiers en entier (jusqu'à 5,3 Mo) : interroger une clé.

| Fichier | Contenu |
|---|---|
| `manifest.json` | Liste des fichiers, avec taille et empreinte SHA-256 ; `updated` : heure UTC du dernier changement de l'un d'eux (D86) |
| `packs/<id>.json` | Un guide, textes compris (`texts.fr`, `texts.en`) |
| `catalogue/data.json` | Tous les succès, sans textes ; `modes` : catégories de chaque mode (D88), `fractals` |
| `catalogue/fr.json`, `en.json` | Textes du catalogue, à plat |
| `vault/data.json`, `fr.json`, `en.json` | Chambre forte du sorcier (D84) : `season`, `currency` (id, icon), `resets` (`daily`, `weekly`), `objectives` `wv-<id>` (`api`, `track`, `acclaim`, `match` : clauses `traits`, `kinds`, `maps`, `target`, `enemies`, `activities`, l'une suffit, vide = partout ; lot C, D92), `types` (traits qu'apporte une action d'un guide selon son type), `listings` (`item`, `count`, `type`, `cost`), `items` ; textes `vault.season.title`, `vault.currency.title`, `objectives.wv-<id>.title`, `items.<id>.title` |
| `activities/data.json`, `fr.json`, `en.json` | Activités (lot E, D95) : `activities` `act-<nom>` (`kind`, `map`, `traits`, `cycle`, `names` segments du wiki, `wiki`, `waypoint` : `id`, `code`, `coord` si connue ; fractales `act-fractal-<nom>`, D96 : sans `cycle`, `scales`, `actions` du catalogue incluses ; `rewards` garanties, D97 : `name`, `item`, `qty` texte du wiki, `limit` `DAY`/`WEEK`) ; textes `items.<id>.title` ; textes `activities.<id>.title` (anglais, sauf fractales liées au wiki français) |

## Structure (guide et catalogue)
| Table | Champs | Seulement |
|---|---|---|
| `objectives` `ach-<id>` | `api`, `tiers`, `validation`, `members`, `completion`, `reset` (`period` `DAY`/`WEEK`, `at`, D81), `festival` (D83) | |
| | `category` (absente : hors catégorie), `rank`, `icon`, `values` (`points`, `coins` : une valeur par palier), `rewards`, `dormant`, `wiki` (titre de page par langue), `period` (D81), `source: "wiki"` (D80), `estimated` (`coins` estimé, `items` coffres, D82) | catalogue |
| `actions` | `contributes` (`objective`, `amount`, `element.index`), `conditions`, `repeat`, `scope`, `location`, `event` | |
| `actions` `gen-<id>`, `oots-…`, `sii-…` | `quest` (étape lue dans l'API), `unlocks` (accès ouverts) | guide |
| `actions` `cat-<id>`, `cat-<id>-<carte>` | `guide: false`, sans texte | catalogue |
| `unlocks` | `scope`, `group`, `verify`, `mastery` [id, niveau], `access` (contenus du compte, un seul suffit, D85) | guide |
| `events` | `availability`, `cycle`, `location` | guide |
| `locations` | `kind` (`POINT` : lieu exact), `map`, `waypoints`, `coord` | |
| `waypoints` | `code` (à coller dans le jeu), `coord`, `map` | |
| `categories`, `groups`, `items`, `icons` | `order`, `icon`, `group` | catalogue |
| `festivals` | `windows` : jours UTC [début, fin] de chaque édition (D83) | catalogue |

- `conditions` : `unlock:<id>` ou `objective:<id>`, combinés par `all` ou `any`.
- `icon` : partie variable de `https://render.guildwars2.com/file/<icon>.png`.
- `rewards` : `Item` (id, count), `Title` (id), `Mastery` (region), `Coins` (count, en cuivre). `values.coins` aussi, prix et taxe compris ; `pricedAt` : jour du relevé.
- Lieu dans le moteur : `map:<id>`, ou `objective:<id>` quand l'action n'a pas de carte.

## Textes
| Clé | Contenu |
|---|---|
| `objectives.<id>.title`, `.requirement` | Nom du succès ; ce que le jeu demande (catalogue) |
| `elements.<id>.<n>.title`, `.hint` | Élément et indice ; numérotation à trous possible |
| `actions.<id>.title` | Ce qu'il faut faire (guide) |
| `events.<id>.title`, `.before.<n>`, `.meta`, `.trigger` | Nom officiel, suite, méta-événement, déclencheur |
| `unlocks.<id ou groupe>.title` | Accès |
| `items`, `titles`, `maps`, `waypoints`, `categories`, `groups` + `.<id>.title` | Noms du jeu |

## Ajouter un champ
1. Le produire : `catalogue.py`, ou `compile.py` pour un guide.
2. Le lire : type `Extra` et `contentOf` de `content.ts` (client), types de `pack.ts` (moteur) seulement si le moteur s'en sert.
3. Recompiler, `tools/check.sh`, puis compléter cette fiche. Modèle de données : accord du propriétaire (`AGENTS.md`).

## Repères
*Saisons des dragons* = `ach-5790` ; gobeurs = `ach-8780` ; Frontière de Bjora = `map:1343` ; catalogue : 8 675 succès ; Mineur quotidien de *End of Dragons* = `ach-6450`.

## Outils
### tools/code-index.py
`symbols()` relève les fonctions ; `check()` compare les fiches au code.
### tools/check.sh
Tous les contrôles. Un nouveau contrôle = une ligne `step`.
### tools/publish.sh
Construit le site ; `--push` l'envoie sur `gh-pages` (accord du propriétaire requis).
### tools/ui-test/browser.mjs
`open()` : pilote Firefox et sert `client/dist/`.
### tools/ui-test/fake.mjs
Le faux compte, commun aux essais et aux captures.
### tools/ui-test/look.mjs
Capture d'une zone de l'écran ; emploi : `look.md`.
### tools/read-guard.py
Crochet Claude Code (`.claude/settings.json`) : refuse les lectures en entier, règle 2 de `AGENTS.md`. `problem()` décide.
### tools/ui-test/run.mjs
Les essais, sur un faux compte. Un essai = une ligne `expect`.
