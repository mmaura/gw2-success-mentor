# État du projet — GW2 Success Mentor

**Mise à jour :** 4 décembre 2026
**Portée :** état de conception constaté dans les documents du dépôt et décisions consignées à cette date.

## Phase actuelle

La priorité demeure la phase 1 : conception du modèle de données universel. `DATA_MODEL.md` formalise les domaines, entités, règles métier, cardinalités et diagrammes conceptuels. Les choix d’implémentation restent volontairement ouverts.

Les règles conceptuelles examinées avec le propriétaire ont été précisées dans le modèle, notamment :

- la composition d’un objectif et sa validation directe peuvent exister séparément ou ensemble ; quand elles coexistent, l’objectif déclare `ALL` ou `ANY` ;
- les arbres `ALL`/`ANY` utilisent une évaluation à trois états (vrai, faux, inconnu), avec la même sémantique pour les conditions, compositions et validations ;
- l’absence d’information reste inconnue ; les preuves contradictoires ne sont pas départagées automatiquement ;
- une preuve API admise peut valider un objectif sans identifier l’action qui l’a produite ;
- les portées d’exécution, d’effet et de validation sont distinctes ; les limites de répétition et cooldowns peuvent se cumuler ;
- les événements, occurrences, participations et validations restent des concepts distincts, et les cycles de dépendances sont invalides même dans une branche `ANY`.

Une revue de cohérence a relevé puis corrigé l’obligation contradictoire d’avoir une validation directe pour toute cible, même lorsque sa composition par objectifs suffisait. Le texte, les cardinalités et le diagramme ont été alignés sur la règle d’achèvement.

Cette revue et les arbitrages associés ne constituent pas encore une approbation globale de chaque élément du modèle conceptuel.

## Documents de référence

- `AGENTS.md` — consignes de développement et priorité de travail.
- `docs/WORKFLOW.md` — méthode de collaboration et statuts des décisions.
- `docs/PROJECT_SPECIFICATION.md` — vision et exigences fonctionnelles.
- `docs/DATA_MODEL.md` — contrat conceptuel du modèle de données et choix d’implémentation ouverts.
- `docs/SOFTWARE_ARCHITECTURE.md` — première synthèse des responsabilités et interactions logicielles ; statut de validation à confirmer.
- `docs/PROJECT_STATUS.md` — état et prochaine étape.

`AGENTS.md` référence également `README.md`, qui ne figure pas dans l’inventaire documentaire examiné.

## Sujets ouverts

- La validation finale du modèle conceptuel dans son ensemble reste à obtenir ; les réponses apportées aux questions ciblées ne valent pas approbation globale.
- `DATA_MODEL.md` conserve des choix d’implémentation ouverts : représentation des arbres, stockage des états, déduplication et conservation des observations, fraîcheur des sources, fuseaux et précision des calendriers, états d’exécution et de participation, et format/validation des packs.
- La règle est claire sur le fait qu’un `ActionPlan` peut concerner un personnage selon sa portée, mais la contrainte rendant ce personnage obligatoire pour une planification à portée personnage mérite d’être harmonisée avec celle déjà écrite pour `ActionExecution`.
- Le statut de validation des décisions de `SOFTWARE_ARCHITECTURE.md`, le périmètre des services distants facultatifs et le découpage des phases restent à confirmer et à réconcilier avec `PROJECT_SPECIFICATION.md` et `AGENTS.md`.

## État des modifications

`DATA_MODEL.md` a été modifié dans l’espace de travail pour intégrer les règles confirmées et corriger l’incohérence relevée. `PROJECT_STATUS.md` est actualisé en conséquence. Ces modifications restent à examiner et à enregistrer dans Git par le propriétaire ; aucun commit n’a été effectué.

## Prochaine étape recommandée

Effectuer une validation finale du contrat conceptuel de `DATA_MODEL.md`, en vérifiant les entités, règles et cardinalités dans leur ensemble. Garder les choix d’implémentation listés comme ouverts et ne pas commencer l’implémentation du moteur ou de l’interface avant cette validation.
