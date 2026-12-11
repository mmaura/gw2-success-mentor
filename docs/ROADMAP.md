# Feuille de route (D14)

| Phase | Contenu | Statut |
|---|---|---|
| 1 — Modèle de données | 1a. Exploration des données réelles (D19) : échantillons API publique, API du compte et wiki, via `tools/explore/` ; note de constats confrontant le modèle aux données. 1b. Contrats couvrant : objectifs, actions, dépendances, conditions alternatives, cooldowns, événements programmés, localisations, ressources, méthodes de validation, états personnels. Générique : un nouveau contenu ne modifie pas le moteur. | Terminée (D46) |
| 2 — Premier pack GW2 | Référentiel complet *Saisons des dragons* : 24 méta-succès, sous-succès, IDs API, actions concrètes, prérequis, waypoints, horaires, cooldowns, durées estimées. Données sourcées (I4). | Structure complète ; détails à compléter (`TODO.md`) |
| 3 — Data Builder (CLI) | Extracteurs, validateurs, compilateurs JSON. Catalogue complet automatique (D47). | Wrappers, bases, générateur (D52, D56) et compilation faits ; publication à venir |
| 4 — Moteur de planification | Algorithmes d'optimisation et d'explicabilité, tests. | **En cours** : conception validée (D62), lots 1 et 2 du moteur faits |
| 5 — Application web | Tableau de bord, connexion API, stockage local, recherche (D47), recommandations. | À venir |

Après le premier pack : étendre le modèle aux objectifs périodiques (Q25–Q29) et aux objets légendaires (Q30–Q33).

Règle : commencer par un modèle solide et un premier pack fonctionnel, sans complexité prématurée.
Les outils d'exploration (1a) sont jetables ; le Data Builder est `builder/`.
