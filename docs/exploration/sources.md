# Modèle des sources (D56)

Ce que chaque source contient, ce qu'on en lit et ses pièges. Code : `builder/progression_builder/wrappers/`. Chiffres du 2026-12-11.

## API du jeu (`api.guildwars2.com/v2`)
| Donnée | Constat |
|---|---|
| Succès | 8 600, dont 7 243 dans une catégorie visible. Aucun lien d'un méta vers ses enfants. Pour un méta « Return », catégorie = méta + sous-succès. |
| `requirement` | Le nombre est retiré du texte : deux espaces à sa place (en français, espace + espace insécable). |
| `bits` | Éléments d'un succès ; `Text`, `Item`, `Skin`, `Minipet`, ou sans type (96). |
| Objets | 1 300 identifiants cités par des succès sont absents de `/v2/items`. |
| Cartes | `region_id` de `/v2/maps` parfois faux (Ember Bay) ; certaines cartes publiques n'ont pas de `continent_id`. |
| Étapes d'histoire | Noms parfois en double entre saisons. |
| Recettes | 13 431, artisanat seulement ; 18 légendaires sur 206. Pas de forge mystique. |
| Prix | `/v2/commerce/prices` : seuls 29 des 1 004 objets donnés par des succès proposables se vendent ; le contenu des 322 coffres n'est pas connu. Demander seulement des objets non vendables : 404. |
| Points de passage | Deux à quatre sur beaucoup de cartes récentes. `sectors` donne le centre d'un secteur, utile quand le wiki n'a que son nom. |
| Tuiles | `tiles.guildwars2.com/1/1/{z}/{x}/{y}.jpg` ; `z` = 7 : un pixel par unité du continent. L'étage 1 couvre les cartes essayées ; l'étage 49 répond 404. |

## Le Bus Magique
Seule la recherche `lebusmagique.fr/search/site/?q=` sert, en lien (D75) : précise pour un nom propre, faible pour des mots courants.

## Wiki (`wiki.guildwars2.com`)
Accès : D57, D58. Adresse limitée à environ 2 000 caractères (403 au-delà). Contenu sous GFDL : on ne reprend que des faits.

| Forme | Constat |
|---|---|
| Ligne de succès | Modèle `Achievement table row`, sur 413 pages. Les trouver par `embeddedin`, jamais en devinant leur nom. |
| Champ `objectives` | Deux sens : sous-succès (liens `#achievement<ID>`) ou lieux et événements à faire. Un ID absent de l'API se répare par le nom du lien. |
| Fiches (infobox) | Lieu, coordonnées, `requires` (accès : `hot`, `lws3`…). `location` est souvent un secteur, à rapprocher de l'API. |
| Étape d'histoire (`Story infobox`) | `id` = étape de l'API, sauf erreur (une page d'événement reprend l'`id` d'une étape) ; `prev` et `next` = étapes voisines. Lien retenu seulement s'il est réciproque et dans la même saison. |
| Accès à une carte | Phrase régulière : « available via [[Living World Season N]] episode [[X]] (or [[Y]]) ». L'épisode d'un méta n'est pas toujours celui de sa carte. |
| Tableaux | `Collection table row`, `Objectives table row`. Ordre du wiki = ordre de l'API dans 452 succès sur 496 ; `custombits` donne l'ordre sinon. Un nombre de lignes égal ne prouve rien. |
| `Collection table` seul | Rempli depuis les pages d'objets (environ 445 collections, non lues). |
| Horaires | `Widget:Event timer/data.json` : segments, `partial` (début de journée) puis `pattern`. Le wiki français (`Widget:Données des événements`) n'est plus modifié depuis 2020 (D98). |
| Noms français | Lien `[[fr:…]]` de la page anglaise, sinon `list=langbacklinks` sur `wiki-fr.guildwars2.com` (D96, D98). Page d'un world boss : son nom ; page de l'événement : une phrase. |

### Données sémantiques (`action=ask`)
Déjà structurées, mais coûteuses pour le wiki : 100 résultats et 8 valeurs par requête au plus, sans nouvel essai.

| Besoin | Requête |
|---|---|
| Forge mystique | `[[Has context::Recipe]][[Has recipe source::Mystic forge]][[Has output game id::…]]` |
| Vendeurs | `[[Sells item::<page>]]` |
| Récompenses, coffres | `[[Rewards item::<page>]]`, `[[Contains item::<page>]]` |

Le nom de page d'un objet peut porter une ancre (`…#item1`, variantes d'armure) : le prendre dans les ingrédients des recettes.

## metaforge.app (écarté, D98)
Constat du 2026-12-13. `/api/guild-wars-2/event-timers` : copie du `data.json` du wiki antérieure à sa révision du 2026-09-17 (43 entrées sur 45, convergences et `voe-eg` anciens), anglais seul. `/api/guild-wars-2/special-events` : 74 éditions de festivals marquées `source: wiki`, anglais seul, sans Poisson d'avril ni Gnashbash ; heures uniformes (début 16 h ou 17 h UTC, fin 19 h ou 20 h UTC), non sourcées (I4). Pages HTML refusées aux clients automatisés (403).

## Bases produites (`build/base/`, hors Git)
- `achievements.json` : un enregistrement par succès. `elements[].wiki.match` = `name` ou `position` (moins sûr).
- `objects.json` : 206 légendaires et leurs composants (`craft`, `forge`, `vendors`, `origins`).
- `COVERAGE.md`, `OBJECTS.md` : ce qui n'a pas été lu.

## Limites connues
- Forge : résultat aléatoire lu comme certain (Q33) ; quelques recettes retirées du jeu.
- Vendeurs cherchés seulement pour les objets sans autre origine : des achats possibles manquent.
- Monnaies et améliorations de guilde ignorées dans le calcul des chaînes complètes.
