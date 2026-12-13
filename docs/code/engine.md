# Code — moteur (`engine/`)

Règles : `docs/ENGINE.md`. TypeScript 7 strict, sans dépendance ; fonctions pures, l'heure est un argument (I5).

**Trajet** : `index.ts` → objectifs → accès → actions utiles et leur classe → choix → question.

### engine/src/index.ts
`situation()` enchaîne les étapes, `recommend()` ajoute le choix et la question. `outlook()` : par objectif, ce qui l'avance ou le bloque. Seule porte d'entrée : le client n'importe que ce fichier.

### engine/src/pack.ts
Types du contenu. `merge()` réunit guides puis catalogue : le premier l'emporte, et une action du catalogue ne sert plus un objectif déjà guidé ; une action sans contribution propre (activité) est gardée. `get()` lève une erreur sur une référence inconnue. `required()` : conditions indispensables, `leaves()` : toutes.

### engine/src/facts.ts
Types seulement : `Facts` (lecture, accès déclarés, réalisations) et `Context` (heure, favoris ou priorités du mode, lieu, refus, action choisie, festivals désactivés).

### engine/src/logic.ts
Vrai, faux, inconnu : `all()`, `any()`, `atLeast()`.

### engine/src/objectives.ts
`objectiveStates()` : état de chaque succès. `evaluate()` traite les méta-succès.
- Piège : méta-succès `EQUIVALENT` dont la lecture contredit les membres → `CONFLICTING`, donc inconnu.
- Piège : absent de l'API = zéro seulement si la règle dit `absent: NOT_STARTED`.

### engine/src/accesses.ts
`accesses()` : déclarations du joueur (`declared()`), sinon déductions (`fromProgress()`, `fromExecutions()`).
- Piège : un accès de portée personnage reste inconnu sans personnage choisi.

### engine/src/actions.ts
`actionStates()` : actions utiles, classe, raisons, favoris servis, objectifs remplis en passant (`passing`, D87). `needs()` : objectifs à atteindre depuis des racines, prérequis compris — c'est là que les favoris se transmettent (D74). `gainsOf()` : ce que l'action apporte encore. `classify()` : `READY`, `UNCERTAIN`, `TO_CONFIRM`, `BLOCKED`. `limitOf()`, `awaiting()` : déjà fait.
- Racines = succès actifs, favoris et périodiques proposés (`periodic.ts`). Un succès dormant n'est proposé que favori. `offerOf()` : `NOT_OFFERED` bloque, `OFFER_UNKNOWN` réserve.
- Nouveau code de raison : type `Reason` ici, texte dans `fr.json` du client, fonction `say` de `report.ts`.

### engine/src/schedule.ts
`windowAt()` : fenêtre d'événement en cours ou prochaine ; `windowsBefore()` : fenêtres d'ici une heure donnée. `periodAt()` : période d'une limite ou d'une remise, `DAY` ou `WEEK` (« MON 07:30 »).

### engine/src/farm.ts
Mode *Farm* (D88) : `farm()` ordonne les activités à horaire, en cours d'abord (plus d'objectifs en passant, puis fermeture), puis à venir dans l'horizon.
### engine/src/periodic.ts
Objectifs périodiques (D81). `current()` : oublie la progression lue avant la remise (appelé par `index.ts`). `offered()` : au programme, d'après `Facts.offers`. `periodicRoots()` : périodiques proposés d'office selon le but, sauf festival désactivé (`festivalsOff`). `festivalAt()` : festival ouvert, fermé, incertain (D83), aussi pour le client.

### engine/src/choice.ts
`choose()` : action choisie par le joueur, sinon événement urgent avant une remise, événement du lieu, action du lieu, meilleur autre lieu (D99). Sous-fonctions internes `elsewhere`, `alternativesTo`, `whyNot` ; `loose` : rappel sans guide ni lieu, ni remplaçant (D69) ni proposé si autre chose sert. `describe()` calcule ce qui sert aux critères ; `chancesIn()` : occasions avant la remise ; `CRITERIA`, `byPlace` et `byEvent` les ordonnent ; `byRank` : `Context.priority`. `upcomingOf()` : prochain retour, favoris seulement s'il y en a. `whyOf()` et `reservesOf()` : explications.
- Les critères s'ajoutent dans `CRITERIA` ; leur ordre est la règle.
- Performance : 5 000 actions en 90 ms ; pas de recherche linéaire par action (utiliser des `Map`).
- Nouveau code `Why` : mêmes suites que `Reason`.

### engine/src/goal.ts
`worthOf()` : gain d'une action selon le but (D78), méta-succès compris ; `ranks()` : ordre de préférence.

### engine/src/question.ts
`questionFor()` : une question au plus. `access()` cherche celle qui libère le plus d'actions.

### engine/tools/report.ts
Bilan en ligne de commande, lit `samples/account/` (accord du propriétaire requis pour relire le compte). Heure au format `2026-12-11T20:00`.

## Tests
`engine/test/helpers.ts` fabrique pack, faits et contexte. Dans `choice.test.ts`, `world` donne deux méta-succès A et B (actions a1–a4, b1–b2) et `choice` résume un résultat. `real-pack.test.ts` exige `dist/`.
