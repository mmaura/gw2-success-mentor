# Projet : moteur intelligent de progression Guild Wars 2

## 1. Vision du projet

Créer une application web permettant de planifier automatiquement la progression dans Guild Wars 2, en commençant par le succès **Saisons des dragons**.

L'objectif est de disposer d'un tableau de bord qui indique en permanence au joueur :

- Ce qu'il lui reste à accomplir.
- Quelle activité réaliser ensuite.
- Où se rendre (carte et point de passage).
- Quand réaliser l'activité.
- Quelles autres activités peuvent être regroupées avec elle.
- Pourquoi le moteur recommande cette activité.

L'utilisateur ne doit pas avoir à réfléchir à son parcours.

Le système doit s'adapter à la durée réelle de chaque session : 30 minutes, 1 heure, une demi-journée ou davantage.

Le projet ne doit pas être limité à Saisons des dragons. Il doit pouvoir intégrer d'autres succès et objectifs de progression.

## 2. Principes architecturaux

### Architecture générale

Privilégier une application web statique avec un maximum de logique exécutée côté client.

Le serveur ne doit pas gérer les utilisateurs, les comptes GW2, les clés API ou les progressions personnelles.

Il sert uniquement à distribuer :
- Les fichiers HTML, CSS et JavaScript.
- Les images et icônes.
- Les référentiels JSON.
- Les données statiques pré-calculées.
- Les versions des référentiels.

### Trois composants indépendants

**A. Data Builder (CLI Linux)**

Outil de préparation des données, exécuté ponctuellement ou lors d'une mise à jour.

Il doit permettre :
- L'extraction des données publiques de GW2.
- La récupération des identifiants des succès.
- La construction des dépendances.
- L'association des cartes et waypoints.
- La définition des horaires et cooldowns.
- La validation des référentiels.
- La génération des fichiers JSON distribuables.
- La comparaison entre versions.

**B. Static Data Server**

Hébergement statique des fichiers compilés.

Aucun traitement personnel côté serveur.

**C. Client Web**

Toute la logique personnelle est exécutée dans le navigateur :
- Saisie de la clé API.
- Synchronisation avec l'API GW2.
- Récupération de la progression.
- Stockage des données personnelles.
- Gestion des cooldowns.
- Calcul du parcours optimal.
- choix du succès a jouer
- Affichage des recommandations.
- Affichage de la progression.

## 3. Technologies envisagées

| Composant | Technologie |
|---|---|
| CLI Data Builder | Python |
| Analyse des dépendances | NetworkX |
| Optimisation de référence | Google OR-Tools CP-SAT |
| Application web | TypeScript |
| Planificateur client | Algorithme déterministe |
| Stockage local | IndexedDB |
| Référentiels | JSON |
| Hébergement | Nginx ou serveur statique |

Le problème principal est un problème de recherche opérationnelle et de planification sous contraintes, pas d'apprentissage automatique.

OR-Tools pourra servir à tester et comparer les algorithmes de planification. Le client pourra ensuite utiliser une implémentation TypeScript plus légère.

## 4. Gestion des clés API et sécurité

Chaque utilisateur utilise sa propre clé API GW2.

Principes :
- La clé est saisie directement dans le navigateur.
- Elle n'est jamais transmise au serveur du projet.
- Elle n'est jamais enregistrée dans les référentiels.
- Les données personnelles restent locales.
- Possibilité d'effacer la clé et les données locales.
- Aucun service tiers inutile.

Permissions API envisagées : `account` et `progression`, à vérifier selon les endpoints réellement utilisés.

Les requêtes API seront effectuées directement depuis le navigateur.

Attention :
- Vérifier les contraintes CORS de l'API GW2.
- Ne pas supposer que l'en-tête Authorization fonctionne sans préflight.
- Éviter les scripts tiers.
- Prévoir une Content Security Policy (CSP).
- Étudier les subtokens GW2 pour limiter l'exposition des clés principales.

La clé reste accessible au JavaScript de l'application et aux outils réseau du navigateur. Une compromission du site pourrait donc l'exposer.

## 5. Modèle de données universel

Le moteur doit être indépendant des contenus et des succès particuliers.

Il doit manipuler plusieurs types d'entités.

### Objectifs

Représentent les résultats à atteindre :
- Succès.
- Méta-succès.
- Sous-succès.
- Collections.
- Objectifs de progression.

### Actions

Représentent les opérations concrètes réalisées par le joueur :
- Terminer un événement.
- Participer à un World Boss.
- Réaliser un méta-événement.
- Récolter un objet.
- Fabriquer un composant.
- Explorer une zone.
- Terminer une instance d'histoire.
- Acheter un objet.
- Obtenir une ressource.

Chaque action doit pouvoir comporter :
- Un identifiant unique.
- Une description.
- Un type.
- Une durée estimée.
- Une localisation.
- Un waypoint.
- Des prérequis.
- Des objectifs validés.
- Des conditions de disponibilité.
- Des informations de vérification API.

### Dépendances

Les actions peuvent dépendre les unes des autres.

Le moteur doit prendre en charge :
- Les dépendances simples.
- Les dépendances multiples.
- Les alternatives (A OU B).
- Les conditions combinées (A ET B).
- Les actions répétables.
- Les ressources nécessaires.

Utiliser un graphe orienté de dépendances, avec détection des cycles.

### Localisation

Chaque action géographique doit pouvoir référencer :
- Identifiant de carte.
- Coordonnées.
- Point de passage.
- Nom du waypoint.
- Temps de déplacement estimé.
- Une indication sur le chemin a suivre pour se rendre du point de passage à la zone cible.

Les déplacements doivent être pris en compte dans l'optimisation du parcours.

## 6. Gestion des cooldowns

Les cooldowns sont une caractéristique essentielle du moteur.

Il faut distinguer :
- Durée d'exécution de l'action.
- Temps de recharge.
- Date de disponibilité suivante.
- Type de réinitialisation.

Types de cooldowns à prendre en charge :
- Par personnage.
- Par compte.
- À durée fixe.
- Quotidien avec réinitialisation à une heure précise.
- Hebdomadaire.
- Déclenché par une action préalable.
- Lié à une disponibilité extérieure.

Exemple : fabrication quotidienne.

Une action de craft peut prendre 5 minutes et déclencher un cooldown de 24 heures ou qui reset a horraire fixe. Le moteur doit enregistrer sa réalisation, puis proposer d'autres activités pendant l'indisponibilité.

Les cooldowns doivent être séparés des durées d'exécution.

L'état personnel des cooldowns est stocké localement.

Attention : l'API GW2 ne fournit pas nécessairement tous les états de cooldown. Certaines informations devront être suivies manuellement ou déduites de données disponibles. Le moteur doit distinguer les disponibilités vérifiées des disponibilités supposées.

## 7. Gestion des événements temporisés

Certains objectifs nécessitent de participer à des événements qui se déroulent à des heures précises.

Exemples :
- World Boss.
- Méta-événements.
- Chaînes d'événements.
- Événements cycliques.

Le moteur doit distinguer :

1. Événements à horaires fixes.
2. Événements récurrents.
3. Événements déclenchés par les joueurs.
4. Événements à disponibilité variable.

Chaque événement doit pouvoir comporter :
- Heure de début.
- Fuseau horaire.
- Récurrence.
- Durée estimée.
- Marge d'arrivée recommandée.
- Carte et waypoint.
- Objectifs associés.
- Source de l'horaire.
- Date de dernière vérification.
- Niveau de fiabilité.
- prérequis au déclenchement

L'API `/v2/worldbosses` fournit une liste de World Boss, mais ne constitue pas un calendrier complet des événements.

Les horaires devront provenir d'un référentiel indépendant et vérifié.

Le moteur doit anticiper les événements afin de ne pas manquer une occasion rare de validation.

## 8. Moteur de décision et optimisation

Le moteur doit être déterministe et explicable.

Il ne doit jamais fonctionner comme une boîte noire.

### Étapes de calcul

1. Récupérer la progression réelle du compte.
2. Identifier les objectifs incomplets.
3. Éliminer les actions déjà réalisées.
4. Vérifier les dépendances.
5. Vérifier les cooldowns.
6. Identifier les événements à venir.
7. Regrouper les actions géographiquement proches.
8. Calculer les déplacements.
9. Optimiser l'ordre des actions.
10. Générer les recommandations.

### Critères d'optimisation

- Nombre d'objectifs validés simultanément.
- Temps de jeu actif.
- Temps de déplacement.
- Temps d'attente.
- Proximité géographique.
- Disponibilité des événements.
- Risque de manquer un événement.
- Dépendances et prérequis.
- Ressources disponibles.

Les contraintes strictes doivent être séparées des préférences.

Exemple :
- Un événement à heure fixe est une contrainte.
- Préférer rester sur une carte est une préférence.

Une fonction de coût pourra servir de base :

C = αT + βD + γW + δR

Avec :
- T : temps de jeu actif.
- D : temps de déplacement.
- W : temps d'attente.
- R : pénalité liée au risque de manquer un événement.

Les coefficients doivent être configurables.

### Explicabilité

Chaque recommandation doit pouvoir expliquer pourquoi elle a été choisie.

Exemple :

« Cette activité est prioritaire car elle valide deux objectifs incomplets, son événement commence dans 25 minutes et trois autres objectifs peuvent être réalisés sur la même carte. »

Le moteur pourra également expliquer pourquoi une alternative a été écartée.

## 9. Adaptation à la durée des sessions

Le joueur ne définit pas nécessairement son temps disponible à l'avance.

Le moteur doit proposer une prochaine action et recalculer le planning après chaque validation ou synchronisation.

Il doit pouvoir :
- Proposer une activité courte.
- Enchaîner plusieurs objectifs sur une carte.
- Préparer un événement à venir.
- Éviter les temps morts.
- Préparer des actions pour le lendemain.
- Recalculer les priorités dynamiquement.

Le système doit toujours privilégier une prochaine action concrète.

## 10. Organisation des packs de progression

Le moteur ne doit pas connaître les règles particulières de chaque succès.

Les contenus sont distribués sous forme de packs indépendants.

Exemple d'arborescence :

```text
progression-engine/
├── engine/
│   ├── dependency-resolver/
│   ├── cooldown-manager/
│   ├── scheduler/
│   ├── route-optimizer/
│   └── progress-tracker/
│
├── builder/
│   ├── extractors/
│   ├── validators/
│   ├── compilers/
│   └── exporters/
│
├── packs/
│   └── gw2/
│       ├── seasons-of-dragons/
│       ├── legendary-amulets/
│       └── legendary-weapons/
│
├── client/
│   ├── api/
│   ├── planner/
│   ├── storage/
│   └── ui/
│
└── dist/
    ├── manifest.json
    └── packs/
```

Ajouter un nouveau succès ne doit pas nécessiter de modifier le moteur.

## 11. CLI Linux envisagé

Nom provisoire : `progression-builder`.

Commandes envisagées :

```bash
progression-builder init
progression-builder fetch gw2
progression-builder validate seasons-of-dragons
progression-builder inspect achievement 12345
progression-builder graph seasons-of-dragons
progression-builder build seasons-of-dragons
progression-builder export --output ./dist
progression-builder diff version1 version2
```

Le CLI doit notamment détecter :
- Dépendances circulaires.
- Succès API introuvables.
- Actions sans localisation.
- Cooldowns incohérents.
- Objectifs sans méthode de validation.
- Actions orphelines.
- Horaires manquants ou non vérifiés.

Les builds doivent être reproductibles.

## 12. Sources et ressources GW2

Sources à exploiter :
- API officielle : https://wiki.guildwars2.com/wiki/API:Main
- Documentation des succès : https://wiki.guildwars2.com/wiki/API:2/achievements
- Documentation des cartes : https://wiki.guildwars2.com/wiki/API:2/maps
- Documentation des World Boss : https://wiki.guildwars2.com/wiki/API:2/worldbosses
- Wiki officiel communautaire : https://wiki.guildwars2.com/
- Calendrier communautaire : https://gw2timer.com/

Les IDs, horaires, waypoints et relations entre objectifs doivent être vérifiés avant intégration. Les exemples JSON discutés précédemment sont illustratifs et ne constituent pas encore un référentiel validé.

---

# 13. Prochaines étapes du projet

Ne pas commencer immédiatement le développement de l'interface web.

La priorité est de définir le contrat de données universel.

### Phase 1 — Conception du modèle

Définir précisément :
- Objectif.
- Action.
- Dépendance.
- Condition alternative.
- Cooldown.
- Événement programmé.
- Localisation.
- Ressource.
- Méthode de validation.
- État personnel.

### Phase 2 — Premier pack GW2

Construire le référentiel complet de Saisons des dragons :
- Les 24 méta-succès.
- Tous les sous-succès.
- Les IDs API.
- Les actions concrètes.
- Les prérequis.
- Les waypoints.
- Les horaires.
- Les cooldowns.
- Les durées estimées.

### Phase 3 — CLI Data Builder

Développer les extracteurs, validateurs et compilateurs JSON.

### Phase 4 — Moteur de planification

Développer et tester les algorithmes d'optimisation et d'explicabilité.

### Phase 5 — Application web

Développer le tableau de bord, la connexion API, le stockage local et l'interface de recommandations.

---

# 14. Principes à conserver pendant le développement

1. Priorité au traitement côté client.
2. Aucun backend personnel ou base de données utilisateurs.
3. Le serveur distribue uniquement des fichiers statiques.
4. Les données personnelles restent dans le navigateur.
5. Le moteur doit rester générique et indépendant des packs.
6. Les cooldowns et événements temporisés sont des éléments fondamentaux du modèle.
7. Les recommandations doivent toujours être explicables.
8. Le moteur doit s'adapter à la durée réelle des sessions.
9. Les données statiques doivent être vérifiables et versionnées.
10. Ne pas complexifier prématurément : commencer par un modèle de données solide et un premier pack fonctionnel.

**Objectif final :** un assistant de progression capable de déterminer automatiquement quoi faire, où aller et quand le faire, tout en expliquant chacune de ses décisions.
