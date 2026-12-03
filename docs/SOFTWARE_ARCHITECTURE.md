# GW2 Success Mentor — Première synthèse de l'architecture logicielle

**Statut :** première architecture de référence  
**Périmètre :** décisions de conception prises jusqu'à la décision 39  
**Objectif :** définir les responsabilités logicielles et leurs interactions, sans imposer de framework ni de technologie prématurément.

---

## 1. Vision générale

GW2 Success Mentor est un assistant intelligent de progression dans Guild Wars 2.

Son rôle est de déterminer :
- Les objectifs restant à accomplir.
- Les activités permettant de progresser.
- L'activité la plus pertinente à réaliser ensuite.
- Le lieu et le moment appropriés.
- Les possibilités de regrouper plusieurs activités.
- Les raisons justifiant chaque recommandation.
- Le temps nécessaire pour atteindre les objectifs.

L'application est conçue comme un **assistant de décision**, et non comme un planificateur autonome imposant un parcours.

Le joueur conserve toujours le contrôle : il choisit ses activités, accepte ou refuse les recommandations et peut corriger les informations utilisées par le moteur.

## 2. Principes fondamentaux

### 2.1 Progression globale

Le moteur optimise la progression globale sur l'ensemble des objectifs actifs.

Une activité peut contribuer simultanément à plusieurs objectifs. Sa valeur ne dépend donc pas uniquement du nombre d'objectifs concernés, mais également de la progression réelle qu'elle permet.

### 2.2 Décisions explicables

Chaque recommandation doit pouvoir être expliquée à partir de critères compréhensibles :
- Objectifs concernés.
- Progression attendue.
- Prérequis satisfaits ou restant à satisfaire.
- Disponibilité temporelle.
- Cooldowns.
- Déplacements nécessaires.
- Possibilités de regroupement.
- Durée estimée.
- Informations et connaissances utilisées.

Les règles métier déterminent ce qui est possible. Les modèles statistiques peuvent améliorer le classement, mais ne peuvent pas contourner les règles métier.

### 2.3 Fonctionnement local prioritaire

Le cœur de l'application fonctionne dans le navigateur, sans inscription obligatoire ni serveur personnel.

Les données personnelles sont conservées localement. Les services distants sont facultatifs.

### 2.4 Contrôle du joueur

Le joueur peut :
- Choisir une recommandation ou une alternative.
- Refuser une proposition et en indiquer la raison.
- Confirmer ou corriger une observation.
- Ajouter ou retirer des objectifs suivis.
- Adopter ou abandonner un objectif facultatif.
- Contribuer à l'amélioration des connaissances.

Aucune fonctionnalité de collecte distante ne doit être activée sans consentement explicite.

---

## 3. Responsabilités fonctionnelles

Le moteur est décomposé en responsabilités spécialisées.

| Responsabilité | Rôle |
|---|---|
| Gestion des connaissances | Maintenir le catalogue des succès, événements, recettes, récompenses et prérequis. |
| Gestion du compte | Maintenir les personnages, inventaires, progressions et observations. |
| Analyse des objectifs | Déterminer les conditions restantes pour chaque objectif. |
| Résolution des dépendances | Identifier les activités intermédiaires et résoudre les chaînes de prérequis. |
| Planification temporelle | Gérer les événements programmés, cooldowns, disponibilités et estimations. |
| Moteur de recommandation | Évaluer, classer et expliquer les activités proposées. |
| Gestion des exécutions | Enregistrer les choix, actions réalisées, résultats et retours du joueur. |
| Interface utilisateur | Présenter la progression, les recommandations et les informations nécessaires. |

Ces responsabilités constituent une première décomposition logique. Elles ne signifient pas nécessairement qu'il faudra créer autant de packages ou de services indépendants.

## 4. Logique de progression et de planification

### 4.1 Objectifs et dépendances

Le moteur doit :
- Analyser les objectifs suivis.
- Décomposer leurs conditions.
- Identifier les prérequis directs et indirects.
- Rechercher les activités intermédiaires permettant de débloquer des objectifs.
- Détecter les cycles, contradictions, impossibilités et informations inconnues.
- Éviter les répétitions inutiles.

Les objectifs sont distingués en trois catégories :
1. Objectifs suivis explicitement par le joueur.
2. Objectifs nécessaires comme dépendances.
3. Objectifs facultatifs découverts par le moteur.

Un objectif facultatif ne devient jamais actif sans adoption explicite du joueur.

### 4.2 Planification temporelle

Le moteur doit tenir compte :
- Des événements programmés.
- Des World Bosses et méta-événements.
- Des cooldowns, notamment de craft.
- Des contraintes de disponibilité.
- Des temps d'attente.
- Des déplacements et changements de personnage.

Il doit pouvoir anticiper les activités futures et proposer des activités intermédiaires pendant les périodes d'attente.

Les estimations distinguent :
- Temps de jeu actif.
- Temps d'attente.
- Durée calendaire.
- Temps restant estimé.

Les estimations sont présentées sous forme de fourchettes avec un niveau de confiance.

### 4.3 Recommandations

Le moteur reçoit des données préparées par les autres composants :
- Objectifs et progression.
- Dépendances.
- Connaissances.
- Contraintes temporelles.
- Capacités des personnages.

Il produit des recommandations classées, accompagnées de leurs explications et d'alternatives pertinentes.

Le joueur conserve le choix final.

---

## 5. Architecture technique générale

### 5.1 Architecture locale-first

Les responsabilités sont réparties entre plusieurs environnements.

| Environnement | Responsabilités |
|---|---|
| Navigateur | Interface, moteur métier, analyse, planification, recommandations et données locales. |
| API officielle GW2 | Accès aux informations du compte et aux données disponibles. |
| Hébergement statique | Distribution du catalogue de connaissances versionné. |
| Services distants facultatifs | Synchronisation, contributions communautaires et apprentissage statistique. |

L'application doit rester utilisable hors connexion avec les dernières données disponibles localement.

Les informations indisponibles ou potentiellement obsolètes doivent être signalées.

### 5.2 Architecture en couches

L'organisation du code repose sur quatre couches :

**Domaine métier**
- Objectifs.
- Progression.
- Connaissances.
- Dépendances.
- Actions.
- Événements métier.
- Règles fondamentales.

**Services applicatifs**
- Orchestration des opérations.
- Traitement des événements.
- Analyse des objectifs.
- Planification.
- Recommandations.

**Infrastructure**
- IndexedDB.
- API Guild Wars 2.
- Synchronisation.
- Distribution du catalogue.
- Services distants.

**Présentation**
- Interface utilisateur.
- Visualisation de la progression.
- Recommandations et explications.
- Saisie des retours.

Les règles métier ne doivent pas dépendre des technologies d'infrastructure ou de présentation.

### 5.3 Adaptateurs de sources

Chaque source externe possède son propre adaptateur.

Il est responsable de :
- Récupérer les données.
- Respecter les limites et contraintes de la source.
- Normaliser les informations.
- Conserver provenance, date et fiabilité.
- Signaler les données manquantes et les erreurs.

Le moteur métier utilise un format interne commun et ne dépend pas directement des formats externes.

Les données provenant de l'API officielle, du catalogue communautaire et des saisies manuelles doivent conserver leur provenance.

Une information inconnue ne doit jamais être interprétée automatiquement comme une réponse négative.

---

## 6. Architecture événementielle

Les composants communiquent notamment par des événements métier.

Lorsqu'un changement significatif survient, les composants concernés sont avertis et actualisent leurs propres résultats.

Exemples :
- Validation d'un succès.
- Modification d'un inventaire.
- Changement de personnage.
- Confirmation d'une recette.
- Mise à jour d'une connaissance.
- Refus d'une recommandation.
- Modification d'un objectif.

Le système doit :
- Éviter les recalculs inutiles.
- Gérer les événements reçus plusieurs fois.
- Garantir l'idempotence des traitements.
- Détecter les événements non traités.
- Permettre de reprendre les traitements après une erreur.

### 6.1 Cohérence des données

Deux niveaux de cohérence sont retenus :

**Cohérence immédiate**
- Progression validée.
- Inventaire.
- Prérequis.
- Exécutions.
- Contraintes métier critiques.

**Cohérence éventuelle**
- Analyses d'objectifs.
- Estimations.
- Classement des recommandations.
- Suggestions facultatives.

Les recommandations ne doivent jamais utiliser des données critiques dont la validité est incertaine.

### 6.2 Résilience

Les erreurs temporaires déclenchent des tentatives automatiques.

Les traitements doivent être relançables sans produire de doublons ou de changements incohérents.

Un événement ne doit pas être perdu parce qu'un composant était indisponible.

Si un problème persiste, il doit être signalé et diagnostiquable.

### 6.3 Historique et reconstruction

L'application conserve un historique détaillé :
- Changements de progression.
- Décisions du moteur.
- Recommandations.
- Actions réalisées.
- Observations et corrections.
- Événements métier.

La conservation est différenciée selon la nature des données.

Les événements métier permettent de reconstruire ou vérifier certains états, sans imposer un Event Sourcing intégral.

Des instantanés réguliers de l'état courant sont également prévus.

---

## 7. Versions et mises à jour

Trois systèmes de versionnement indépendants sont retenus :

1. Version du modèle de données.
2. Version des connaissances.
3. Version du moteur logiciel.

Les migrations sont explicites, contrôlées et accompagnées de mécanismes de sauvegarde et de récupération.

Le catalogue de connaissances est distribué indépendamment de l'application.

Les mises à jour sont :
- Vérifiées avant activation.
- Téléchargées si possible de manière incrémentale.
- Conservées localement.
- Réversibles vers une version précédente.

Chaque élément de connaissance possède son propre historique et ses informations de provenance, de validité et de version du jeu concernée.

---

## 8. Connaissances communautaires et apprentissage

Deux mécanismes distincts sont prévus.

### 8.1 Amélioration du catalogue

Les joueurs peuvent signaler :
- Des conditions manquantes.
- Des prérequis incorrects.
- Des méthodes alternatives.
- Des récompenses ou recettes absentes.
- Des informations obsolètes.

Les contributions ne modifient pas directement le catalogue de référence.

Une validation peut être automatisée lorsque des critères de fiabilité suffisants sont réunis. Les cas sensibles ou contradictoires peuvent nécessiter une intervention humaine.

Les contributions doivent rester traçables et réversibles.

### 8.2 Apprentissage statistique

Le joueur peut facultativement transmettre des retours sur les recommandations.

Ces retours peuvent contribuer à l'amélioration des modèles statistiques.

Le consentement doit être :
- Explicite.
- Facultatif.
- Révocable.
- Accompagné d'une explication sur les données collectées et leur utilisation.

Le moteur local reste pleinement fonctionnel sans participation à l'apprentissage collectif.

---

## 9. Synchronisation et compte utilisateur

L'application fonctionne sans compte distant.

Un compte devient nécessaire uniquement pour les services qui le justifient, notamment :
- Synchronisation multi-appareils.
- Services communautaires.
- Participation à l'apprentissage collectif.

La synchronisation doit prendre en charge les modifications réalisées hors connexion sur plusieurs appareils et gérer les conflits sans perte silencieuse de données.

La synchronisation et la participation à l'apprentissage collectif constituent deux consentements indépendants.

---

## 10. Sécurité

Les clés API Guild Wars 2 :
- Restent exclusivement sur l'appareil.
- Ne sont jamais transmises aux serveurs du projet.
- Utilisent uniquement les permissions nécessaires.
- Peuvent être remplacées ou supprimées par le joueur.

Le stockage local ne suffit pas à garantir la sécurité. L'application doit notamment se protéger contre les attaques XSS et éviter d'exposer les secrets dans les journaux techniques.

Les données personnelles et les contributions communautaires doivent être séparées.

La suppression des données personnelles doit être possible, y compris dans les services distants concernés.

---

## 11. Interface utilisateur

Quatre espaces principaux sont envisagés.

**Tableau de bord**
- Progression globale.
- Objectifs actifs.
- Échéances et activités importantes à venir.

**Assistant**
- Recommandations classées.
- Alternatives.
- Explications.
- Durées estimées.

**Objectifs**
- Succès suivis.
- Dépendances.
- Progression détaillée.
- Découvertes facultatives.

**Connaissances**
- Informations du jeu.
- Corrections.
- Observations.
- Contributions communautaires.

L'historique, les diagnostics, la synchronisation et les paramètres techniques restent accessibles dans des espaces secondaires.

---

## 12. Observabilité et tests

### 12.1 Observabilité

Trois niveaux sont prévus :

- Utilisateur : anomalies compréhensibles et données manquantes.
- Diagnostic : événements, traitements, versions et calculs.
- Développement : journaux structurés, métriques, erreurs et traces.

Chaque recommandation doit être traçable jusqu'aux données, connaissances et règles ayant contribué à sa production.

### 12.2 Tests

La stratégie de validation comprend :
- Tests unitaires.
- Tests d'intégration.
- Scénarios métier complets.
- Jeux de données de référence.
- Tests de non-régression.
- Évaluation séparée des modèles statistiques.

Les scénarios doivent notamment couvrir les dépendances ALL/ANY, les cycles, les cooldowns, les événements programmés, les changements de personnage et les données contradictoires.

---

## 13. Performance et traitements asynchrones

Le moteur utilise des calculs incrémentaux.

Lorsqu'un événement survient, seuls les objectifs et dépendances concernés sont recalculés, sauf besoin de vérification globale.

Un gestionnaire de tâches asynchrones local prend en charge les traitements longs :
- Import initial.
- Analyse de dépendances.
- Mise à jour du catalogue.
- Synchronisation.
- Réévaluation complète.

Il gère les priorités, la progression, l'annulation lorsque possible, la reprise et la prévention des doublons.

L'interface ne doit pas être bloquée par ces traitements.

---

## 14. Déploiement progressif

Le développement est organisé en trois phases.

### Phase 1 — Moteur de progression

- Import des données du compte.
- Catalogue initial.
- Objectifs suivis.
- Analyse des prérequis et dépendances.
- Recommandations explicables.
- Progression locale.
- Interface principale.

### Phase 2 — Planification avancée

- Événements programmés.
- World Bosses et méta-événements.
- Cooldowns.
- Regroupement d'activités.
- Estimations temporelles.
- Gestion avancée des personnages.

Les contraintes temporelles doivent néanmoins être anticipées dans le modèle de données dès la première phase.

### Phase 3 — Services collaboratifs

- Synchronisation.
- Contributions communautaires.
- Validation des connaissances.
- Collecte facultative des retours.
- Apprentissage statistique.

---

## 15. Points restant à approfondir

Cette synthèse ne constitue pas encore une architecture technique définitive.

Les sujets suivants devront être précisés avant de figer les choix d'implémentation :

1. Définition des frontières exactes entre modules et contrats d'interaction.
2. Catalogue des événements métier et règles de traitement.
3. Cycle de vie complet d'une recommandation et d'une exécution.
4. Stratégie de synchronisation et résolution des conflits.
5. Gestion détaillée des données obsolètes et contradictoires.
6. Stratégie de stockage et de rétention des historiques.
7. Interfaces entre moteur déterministe et modèle statistique.
8. Définition des contrats entre le navigateur et les services distants.

**Principe directeur :** construire d'abord un moteur local fiable, explicable et testable. Les fonctionnalités collaboratives et statistiques viendront enrichir ce noyau sans le rendre dépendant d'un serveur.
