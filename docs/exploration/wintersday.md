# Cas d'étude : Wintersday 2026, objectif « tout faire » (D19)

Second cas, indépendant de *Seasons of the Dragons*, pour confirmer ou infirmer les constats de `return-to-dragonfall.md` et `seasons-of-the-dragons.md`.
Collecte du 2026-12-09 (festival en cours). Sources : **API**, **CPT** (compte), **WIKI**, **WIKI-DATA** (`Widget:Event timer/data.json`).
Constats d'exploration, pas données de pack (I4).

## 1. Données constatées

### Fenêtre du festival
- WIKI : édition 2026 du 2026-12-08 au 2027-01-05 ; heures de début et de fin non indiquées.
- API : aucune donnée de fenêtre. Les catégories 197 et 198 sont dans le groupe API « Historical » ; WIKI les classe en « Festivals ».
- Calcul à partir de WIKI : 28 jours de quotidiens restants au 2026-12-09 (jour de fin inclus, heure de fin inconnue) ;
  resets hebdomadaires (lundi 07:30 UTC, page *Server reset*) les 14, 21, 28 décembre et 4 janvier → 5 périodes hebdomadaires touchées.

### Succès (API, catégories 98, 197, 198 ; 37 succès)
| Nature | Drapeau API | Nombre | Exemple |
|---|---|---|---|
| Quotidien | `Daily` | 13 aujourd'hui, 13 demain | *Wintersday Cheer* (3263) |
| Hebdomadaire | `Weekly` | 1 | *(Weekly) Wintersday Festivities* (6057), progression en points |
| Annuel | **aucun** (« (Annual) » dans le nom, « once per year » dans WIKI) | 9 | *(Annual) Wintersday Traditions* (4490) |
| Répétable | `Repeatable` | 9 | *Toypocalypse Survivor* (4047), 30 parties |
| Permanent, disponible pendant le festival seulement | aucun | 5 | *Toy Quality Control* (2769) |

- API : la catégorie quotidienne expose `achievements` (aujourd'hui) et `tomorrow` (demain) : 10 communs, 3 propres à chaque jour. Au-delà de demain : rien.
- WIKI : 4490 exige **7 succès annuels parmi 8** ; 4487 (*Annual Traditions*, répétable) exige d'achever 4490, une fois par an.
- WIKI : 3266 (*A Season of Merriment*) exige d'achever **5 fois** le quotidien 3263 au cours du festival.
- WIKI : 6057 progresse en points, « *progress awarded varies based on the activity* » ; barème non indiqué.
- CPT : le compte joue le festival aujourd'hui : 6820 achevé, 1265 à 1/4, 3263 à 1/3 ; quotidiens absents = non progressés aujourd'hui.
- WIKI : activités en instance accessibles à la demande (Toypocalypse, Bell Choir, Winter Wonderland, Snowball Mayhem, Infinirarium, Secret Lair) ;
  aucune dans WIKI-DATA. Le don à Ho-Ho-Tron est un événement à **seuil collectif** (10 or cumulés par les joueurs).
- WIKI : la page « Winter's Presence » décrit une collection (achat de 3 or + 25 004 karma, pendant le festival), pas la catégorie API 198 du même nom.

## 2. Confrontation aux constats précédents

| Constat initial | Wintersday | Verdict |
|---|---|---|
| Composition des métas absente de l'API, présente dans WIKI | 4490, 3266, 4487 : idem | **Confirmé** |
| Seuil « N parmi M » (Q17) | 4490 : 7 parmi 8, sans enfant « bonus » | **Confirmé, généralisé** |
| Divergences API ↔ WIKI (Q24) | Groupe « Historical » ≠ « Festivals » ; homonymie de « Winter's Presence » | **Confirmé** : identifier par ID, jamais par nom |
| Absence dans CPT = non commencé (R15) | Quotidien absent = non progressé **dans la période en cours** | **Précisé** : l'absence dépend de la période |
| Déclenchement collectif (Q20) | Ho-Ho-Tron | **Confirmé** |
| Aucune limite sur les succès (Q22) | Quotidiens, hebdomadaire, annuels : limites **sur les objectifs eux-mêmes** | **Infirmé hors Return** |
| Horaires dans WIKI-DATA (Q23) | Festival absent de WIKI-DATA ; activités sans horaire | Sans objet ici |
| Effets non sollicités (R05) | Coûts en or et karma ; points de 6057 non sourcés | **Nuancé** : effets de ressource utiles, quantités souvent `UNKNOWN` |

## 3. Nouveaux constats pour le modèle

| Élément | Constat |
|---|---|
| `RepeatPolicy` | Portée par `Action` seule ; ici, ce sont des **objectifs** qui se répètent (jour, semaine, année, illimité). Un état d'objectif vaut pour une période. |
| Composition | 3266 et 4487 comptent des **achèvements successifs** d'un objectif périodique, pas des enfants distincts. |
| Disponibilité | Fenêtre saisonnière (festival) et rotation quotidienne publiée la veille : disponibilité d'un objectif connue à horizon limité. |
| Progression pondérée | 6057 : contributions de poids différents selon l'activité, poids inconnus. |
| « Tout faire » | Pour un objectif périodique ou répétable, « tout faire » est ambigu : une fois, à chaque période, ou jusqu'au maximum. |

Questions : Q25 et Q29 tranchées par D81, Q27 par D83 ; Q26 et Q28 ouvertes (`DECISIONS.md`).
