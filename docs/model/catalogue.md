# Entités du catalogue

Données versionnées, sourcées (R17), sans aucun fait personnel. Les cardinalités sont dans `cardinalities.md`.
Les attributs listés sont conceptuels ; leur représentation suit D41.

## Pack
Ensemble cohérent de contenus distribuables : objectifs, actions et données de référence.
Attributs : identifiant stable, nom, version, périmètre, langues déclarées et langue par défaut (D43), version du jeu vérifiée (D45), date de publication, sources.

## Objective
Résultat à atteindre : succès, méta-succès, collection, objectif de progression.
Attributs :
- identifiant (pour un succès : ID API vérifié, D35), nom, description, catégorie ;
- portée de validation (`Scope`) ;
- composition `0..1` : arbre (`logic.md`) dont les feuilles désignent des objectifs enfants ;
- validation directe `0..1` : arbre de `ValidationRule` ;
- `ObjectiveTier` `0..*` ; s'il y en a, aucun des trois attributs d'achèvement (composition, validation directe, `CompletionRule`) n'est porté par l'objectif (R10) ;
- `CompletionRule` (`ALL` | `ANY` | `EQUIVALENT`), présente uniquement si composition et validation directe coexistent (R10) ;
- période `0..1` (`DAILY` | `WEEKLY` | `MONTHLY` | `REPEATABLE`) et remise sourcée (R08) : l'état ne vaut que pour la période en cours ; programme de la période lu à part (D81).

## ObjectiveTier
Seuil quantifié d'un objectif : quantité cible, unité ou fait compté, règle de progression.
Expressions d'achèvement comme pour `Objective` (R10). Porte la quantité cible (R07). Gains éventuels, par nom : points, or (D78) ; part estimée signalée (D82).

## Action
Activité réalisable : participer à un événement, récolter, fabriquer, explorer, acheter, terminer une instance…
Attributs : identifiant, description, type, durée estimée, portée d'exécution, `RepeatPolicy`, arbre de conditions `0..1`, `TheoreticalEffect` `0..*`, `Location` et/ou `EventDefinition` éventuelles, objectifs auxquels elle contribue, références de vérification.

## Activity `[V]` (D92)
Ce que le joueur fait en jeu, et que le moteur propose (D87) : méta-événement, convergence, fractale, world boss, étape d'histoire, tâche de carte.
Attributs :
- identifiant, sorte (`META_EVENT`, `CONVERGENCE`, `FRACTAL` : une par fractale, `WORLD_BOSS`, `STORY`, `MAP`), nom exact dans le jeu ;
- `Location` `0..1` ; la région vient de la carte (API) ;
- `EventDefinition` `0..1`, quand l'activité a un horaire ;
- actions incluses `0..*` : actions du pack réalisables pendant l'activité (succès de la Bataille de Tarir) ;
- `ActivityTrait` `0..*` : ce qu'on y fait, pour les objectifs génériques ;
- récompenses garanties `0..*`, sourcées (mode *Farm*, D88) ; aucun taux de butin non sourcé (Q33) ;
- sources.

Une action rattachée à aucune activité est proposée seule, comme une activité implicite : les packs existants restent valables.

## ActivityTrait `[V]`
Ce qu'une activité fait faire, dans une liste fermée tenue par le projet : `EVENTS`, `KILL`, `CHAMPIONS`, `BOSS`, `GATHER`, `JUMPING_PUZZLE`, `FRACTAL`… Chaque trait est sourcé (wiki, API) ; un trait non sourcé n'est pas déclaré (I4).

## ObjectiveMatch `[V]`
Pour un objectif générique (chambre forte, certains quotidiens), condition sur les activités qui le font avancer, à la place d'actions déclarées une à une : traits exigés (tous), lieu (région, carte ou sorte d'activité), cible nommée (world boss, puzzle de saut, méta-événement), famille d'ennemis, ou « partout ». Une activité le fait avancer si elle y satisfait ; « partout » : toute activité, en passant.
Sans quantité : l'activité fait avancer l'objectif, sans dire de combien (I4) ; l'avancement vient de la lecture du compte. Exceptions : la condition entière (`whole`), où une seule activité désignée remplit l'objectif (world boss, D99) ; un objectif d'événements, où une activité compte au plus pour les événements de son méta-événement (D101). Les conditions sont tirées du titre de l'objectif par une table sourcée (lot C, D90) ; un titre non reconnu laisse l'objectif sans activité.

## AtomicCondition
Feuille d'un arbre de conditions d'action. Elle porte :
- une cible typée : objectif atteint, ressource disponible, déblocage acquis, cooldown, disponibilité d'un événement ;
- une portée ;
- un traitement explicite de la valeur `UNKNOWN`.

## RepeatPolicy
Trois dimensions distinctes :
- **limite** : `UNIQUE`, `UNLIMITED` (selon le contenu connu, D42) ou `LIMITED` (N réalisations par période) ;
- **portée** : `ACCOUNT` ou `CHARACTER` ;
- **période** et règle de reset, si nécessaire (R08).

Une limite quotidienne par compte n'équivaut pas à une limite quotidienne par personnage. La politique décrit ce qui est autorisé ; les réalisations relèvent de `ActionExecution`.

## CooldownRule
Règle statique : déclencheur, durée ou période, heure de référence, fuseau éventuel, portée, source.
Distincte de la durée d'exécution (R08). Cumulable avec `RepeatPolicy` (R09). L'état courant est calculé à part (`AvailabilityState`).

## TheoreticalEffect
Ce que l'action est censée produire. Catégories :
- `RESOURCE` : consommation ou production ;
- `OBJECTIVE_PROGRESS` : progression d'un objectif, d'un palier, ou d'un élément précis d'un objectif (D50) ;
- `UNLOCK` : acquisition d'un déblocage ;
- `AVAILABILITY` : modification de disponibilité ou déclenchement d'un cooldown.

Attributs : catégorie, cible typée, quantité ou règle, portée, conditions d'application éventuelles.

## Resource
Élément quantifiable requis, consommé ou produit.
Attributs : identifiant interne, type, nom, unité ou règle de comptage, référence externe vérifiée si elle existe. La quantité possédée est un fait personnel.

## Unlock
Accès ou capacité requis ou accordé. Attributs : identifiant, description, portée, méthode de vérification (API, ou déclaration du joueur si l'API ne l'expose pas : D33).

## EventDefinition
Sorte d'événement. Attributs :
- type de disponibilité : `SCHEDULED`, `RECURRING`, `PLAYER_TRIGGERED`, `VARIABLE` (dépend d'un état du jeu non observable par l'API, par exemple la progression collective d'une carte ; disponibilité `UNKNOWN` sans signalement) ;
- description du déclencheur, pour `VARIABLE` ;
- nom exact dans le jeu, événements précédents de sa suite, méta-événement éventuel ;
- règle horaire éventuelle ; pour `RECURRING`, règle cyclique : décalage initial depuis 00:00 UTC, puis motif de durées répété jusqu'à 24:00 UTC (D32) ;
- durée estimée, marge d'arrivée ;
- prérequis, `Location`, sources.

Les occurrences sont hors catalogue (`personal.md`, R13).

## Location
Désigne un **point** ou une **zone** (carte entière ou partie), pour une action réalisable n'importe où dans cette zone (D30).
Données :
- référence de carte ;
- coordonnées (point), avec repère et unités ;
- waypoint vérifié ;
- zone, informations de trajet, durée de déplacement estimée.

Facultative pour une action non géographique. Une localisation partielle vaut mieux qu'une valeur inventée (R19).

## ValidationRule
Preuve permettant de conclure qu'un objectif ou un palier est atteint.
Attributs : type de preuve attendue, source admissible, critère, portée, traitement des données absentes, confiance.
Décrit la suffisance de la preuve, pas la causalité (R03).

## Source
Origine d'une donnée : référence, type (`API`, `DOCUMENTATION`, `MANUAL`, `DEDUCTION`), date de vérification ou d'observation, provenance, conditions d'accès éventuelles. La fraîcheur et la confiance appartiennent à l'affirmation, pas à la source (`logic.md`).
