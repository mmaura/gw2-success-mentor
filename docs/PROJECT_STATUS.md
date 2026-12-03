# État du projet — GW2 Success Mentor

**Mise à jour :** 3 décembre 2026  
**Portée :** état documentaire ; les validations non consignées dans le dépôt restent à confirmer.

## Phase actuelle

La priorité indiquée dans `AGENTS.md` et `PROJECT_SPECIFICATION.md` est la conception du modèle de données universel. `DATA_MODEL.md` formalise déjà un contrat conceptuel détaillé. Les documents ne permettent pas de confirmer que ce modèle a reçu une validation finale.

## Documents de référence

- `AGENTS.md` — consignes permanentes aux agents et priorité de travail.
- `docs/WORKFLOW.md` — méthode de collaboration et statuts des décisions.
- `docs/PROJECT_SPECIFICATION.md` — vision et exigences fonctionnelles.
- `docs/DATA_MODEL.md` — concepts métier, règles structurelles et points ouverts du modèle.
- `docs/SOFTWARE_ARCHITECTURE.md` — première synthèse des responsabilités et interactions logicielles ; statut de validation à confirmer.

## Décisions documentées

Les documents établissent comme orientations : traitement local prioritaire, données personnelles conservées côté client, séparation du moteur générique et des contenus GW2, données de catalogue versionnées et vérifiables, ainsi qu’un moteur explicable. Le modèle distingue catalogue, faits personnels, planification, exécution, observations et preuves.

La présence de ces orientations dans les documents ne permet pas, à elle seule, de vérifier leur validation en conversation. Les technologies de `PROJECT_SPECIFICATION.md` sont présentées comme envisagées, et ne sont pas considérées comme adoptées.

## Sujets ouverts

- `DATA_MODEL.md` ne fixe pas comment combiner la composition par objectifs enfants et la validation directe d’un objectif lorsque les deux sont définies.
- `DATA_MODEL.md` énumère des choix d’implémentation encore ouverts, notamment la représentation des arbres, le stockage des états, la déduplication des observations, la fraîcheur des sources et le format des packs.
- `SOFTWARE_ARCHITECTURE.md` liste les frontières et contrats des modules, le traitement des événements, les historiques, la synchronisation et les interfaces avec d’éventuels services distants parmi les sujets à approfondir.
- Le statut de validation de chaque décision d’architecture, des services distants facultatifs et du découpage des phases reste à confirmer.
- `AGENTS.md` cite `README.md`, absent de l’inventaire documentaire examiné.

## Travaux en cours

L’état des lieux documentaire a relevé que `SOFTWARE_ARCHITECTURE.md` existe et contient une première synthèse, tandis que ce fichier de situation était vide. À la date de cette mise à jour, les documents présents dans l’espace de travail n’étaient pas suivis par Git ; leur enregistrement dans l’historique du dépôt reste donc à effectuer par le propriétaire du projet.

## Prochaine étape recommandée

Revoir et valider le modèle de données, en traitant explicitement l’arbitrage sur l’achèvement des objectifs qui combinent composition et validation directe. Confirmer le statut des décisions d’architecture avant de lancer une étape d’implémentation.
