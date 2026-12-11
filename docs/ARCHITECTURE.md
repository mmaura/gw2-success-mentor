# Architecture

Statut : `[P]` sauf les invariants I1–I5 (`AGENTS.md`). Technos adoptées : Python pour le Data Builder (D52), TypeScript pour le moteur (D66), Svelte et IndexedDB pour l'application (D70) ; l'hébergement relève de Q11.

## Composants
- **A. Data Builder** (CLI Linux, `builder/`, en Python : D52).
  - Rôle : extraction des données publiques GW2, IDs de succès, dépendances, cartes et waypoints, horaires et cooldowns, validation, génération JSON, diff entre versions.
  - Détections attendues : cycles, succès API introuvables, actions sans localisation, cooldowns incohérents, objectifs sans méthode de validation, actions orphelines, horaires manquants ou non vérifiés.
  - Builds reproductibles. Exécutable à la main ou en traitement planifié (D22) ; publication selon D24.
  - Commandes existantes : `builder/README.md`. Envisagées : `init`, `fetch gw2`, `validate <pack>`, `inspect achievement <id>`, `graph <pack>`, `build <pack>`, `export --output`, `diff v1 v2`.
- **B. Static Data Server** : distribue HTML/CSS/JS, images, référentiels JSON, données pré-calculées et versions, mis à jour par les traitements planifiés (D22). Aucun traitement personnel. La compilation peut s'exécuter hors du serveur (tâche planifiée d'intégration continue) pour que l'hébergement reste purement statique (Q11).
- **C. Client web** : saisie de la clé, synchronisation API, progression, stockage local, cooldowns, choix du succès, calcul du parcours, affichage. Utilisable hors ligne avec les dernières données locales ; les données obsolètes ou indisponibles sont signalées.

## Arborescence envisagée
```text
engine/   dependency-resolver, cooldown-manager, scheduler, route-optimizer, progress-tracker
builder/  progression_builder/ (wrappers, base, objects, generate, check), config, tests
packs/gw2/<pack>/  pack.json, objectives/ (manuel), generated/, texts/
client/   api, planner, storage, ui
dist/     manifest.json, packs/
```

## Contrôle des packs `[V]` (D41)
Erreurs bloquantes : succès ou waypoint absent de l'API, nom ou paliers différents de l'API, composition différente du wiki (D35), référence inconnue, cycle, objectif sans action, action sans source, langue déclarée incomplète (D43), élément de succès absent de l'API ou sans action (D50).

## Langues `[V]` (D43)
- Données des packs sans texte affichable ; `texts/<langue>.json` par pack, et un fichier par langue pour l'interface et les codes de raison du moteur.
- Noms de succès, cartes et waypoints : API GW2 (`lang` = fr, en, de, es, zh). Noms d'événements : `texts/`.

## Responsabilités logiques
Décomposition logique, qui n'impose pas un package par ligne.

| Responsabilité | Rôle |
|---|---|
| Connaissances | Catalogue : succès, événements, recettes, récompenses, prérequis. |
| Compte | Personnages, inventaires, progressions, observations. |
| Analyse des objectifs | Conditions restantes ; prérequis directs et indirects ; cycles, contradictions, inconnus. |
| Résolution des dépendances | Activités intermédiaires, chaînes de prérequis, pas de répétition inutile. |
| Planification temporelle | Événements, cooldowns, disponibilités, attentes, changements de personnage, estimations. |
| Recommandation | Évaluer, classer, expliquer, proposer des alternatives. |
| Exécutions | Choix, actions réalisées, résultats, retours du joueur. |
| Interface | Présentation. |

## Organisation du code
- Quatre couches : domaine, services applicatifs, infrastructure (stockage, API GW2, catalogue), présentation. Le domaine ne dépend ni de l'infrastructure ni de la présentation.
- Un adaptateur par source externe. Chaque adaptateur respecte les limites de sa source, normalise les données, conserve provenance, date et fiabilité, et signale les manques. Inconnu ≠ négatif (R15).

## Exécution (phases 4–5, à confirmer)
- Recalcul incrémental déclenché par des événements métier (succès validé, inventaire modifié, objectif modifié…).
- Traitements idempotents et relançables ; aucun événement perdu.
- Cohérence immédiate pour la progression, l'inventaire, les prérequis et les exécutions ; cohérence éventuelle pour les analyses, estimations et classements. Une recommandation n'utilise jamais une donnée critique incertaine.
- Historique (progression, décisions, corrections ; pas les recommandations : D66) et instantanés réguliers, sans Event Sourcing intégral.
- Tâches longues asynchrones (import, analyse, mise à jour du catalogue) avec priorité, progression, annulation et reprise. Elles ne bloquent pas l'interface.

## Versionnement
- Trois versions indépendantes : modèle de données, connaissances, moteur.
- Migrations explicites avec sauvegarde.
- Catalogue distribué séparément de l'application. Ses mises à jour sont vérifiées avant activation, incrémentales si possible, conservées localement et réversibles.
- Chaque élément de connaissance porte sa provenance, sa validité et la version du jeu concernée.

## Sécurité
- La clé est saisie dans le navigateur, jamais envoyée au serveur du projet ni écrite dans les référentiels (I2). Le joueur peut la remplacer ou l'effacer avec ses données locales.
- Requêtes API authentifiées depuis le navigateur uniquement, jamais relayées par le serveur (D23). Subtoken dans l'URL, sans journalisation ni cache des URL authentifiées (D25) ; permissions minimales (Q12). Clé principale conservée localement pour émettre les subtokens ; durée choisie par le joueur (D26).
- Aucun script tiers. CSP en place. Protection XSS. Aucun secret dans les journaux.
- Risque accepté (D26) : la clé principale reste accessible au JavaScript de l'application et aux outils réseau du navigateur. Une compromission du site ou du poste l'exposerait.

## Tests et observabilité
- Tests unitaires, d'intégration, de non-régression ; scénarios métier sur jeux de référence. Couverture : ALL/ANY/AT_LEAST, EQUIVALENT, cycles, cooldowns, événements, changement de personnage, données contradictoires.
- Chaque recommandation est traçable jusqu'aux données et règles qui l'ont produite.
- Trois niveaux d'observabilité : utilisateur, diagnostic, développement.

## Pistes technologiques (Q11)
| Composant | Piste |
|---|---|
| Data Builder | Python sans dépendance : adopté (D52) |
| Moteur | TypeScript sans dépendance à l'exécution : adopté (D66) |
| Client | TypeScript et Svelte : adoptés (D70) |
| Stockage local | IndexedDB : adopté (D70) |
| Référentiels | JSON |
| Hébergement | Nginx ou serveur statique ; compilation planifiée sur le serveur ou en intégration continue |

Le problème relève de la recherche opérationnelle, pas de l'apprentissage automatique.

## Hors périmètre (D15)
Comptes distants, synchronisation multi-appareils, contributions communautaires, apprentissage statistique.
