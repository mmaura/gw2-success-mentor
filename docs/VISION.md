# Vision et besoins fonctionnels

## But
Application web qui planifie la progression dans Guild Wars 2. Premier contenu : le succès *Saisons des dragons*. But final : tous les succès, événements et objets légendaires, avec recherche (D47). Les contenus s'ajoutent sans modifier le moteur (I3).

Le tableau de bord indique en permanence :
- ce qu'il reste à accomplir ;
- la prochaine activité ;
- où aller (carte, waypoint) et quand ;
- les activités regroupables ;
- pourquoi cette recommandation.

L'application est un **assistant de décision**, pas un planificateur imposé. Le joueur n'a pas à réfléchir à son parcours mais garde le contrôle :
- choisir ou refuser une recommandation, avec une raison ;
- corriger une observation ;
- ajouter ou retirer des objectifs ;
- adopter ou abandonner un objectif facultatif.

## Objectifs suivis
Trois catégories :
1. Suivis explicitement par le joueur.
2. Nécessaires comme dépendances.
3. Facultatifs découverts par le moteur. Un objectif facultatif ne devient jamais actif sans adoption explicite.

## Sessions
La durée n'est pas déclarée à l'avance (30 min, 1 h, une demi-journée…). Le moteur propose toujours une prochaine action concrète et recalcule après chaque validation ou synchronisation.

Il doit pouvoir :
- proposer une activité courte ;
- enchaîner plusieurs objectifs sur une carte ;
- préparer un événement à venir ;
- éviter les temps morts ;
- préparer le lendemain.

## Cooldowns
Le moteur distingue la durée d'exécution, le temps de recharge, la prochaine disponibilité et le type de reset.

Types à prendre en charge :
- par personnage ;
- par compte ;
- durée fixe ;
- quotidien à heure fixe ;
- hebdomadaire ;
- déclenché par une action préalable ;
- lié à une disponibilité extérieure.

Exemple : un craft de 5 min déclenche un cooldown de 24 h ou jusqu'à un reset fixe. Le moteur enregistre la réalisation et propose autre chose pendant l'indisponibilité.

L'API ne fournit pas tous les états de cooldown : ils sont alors suivis manuellement ou déduits. Le moteur distingue la disponibilité vérifiée de la disponibilité supposée.

## Événements temporisés
Types :
- horaire fixe ;
- récurrent ;
- déclenché par les joueurs ;
- disponibilité variable.

Données utiles :
- début, fuseau, récurrence ;
- durée estimée, marge d'arrivée ;
- carte et waypoint ;
- objectifs associés ;
- prérequis de déclenchement ;
- source de l'horaire, date de dernière vérification, fiabilité.

`/v2/worldbosses` n'est pas un calendrier complet : les horaires viennent d'un référentiel indépendant et vérifié. Le moteur anticipe pour ne pas manquer une occasion rare.

## Localisation
Données : carte, coordonnées, waypoint et son nom, temps de déplacement, indication du chemin entre le waypoint et la cible. Les déplacements entrent dans l'optimisation.

## Moteur de décision
Déterministe et explicable, jamais une boîte noire (I5).

Étapes :
1. Progression réelle du compte.
2. Objectifs incomplets.
3. Élimination des actions faites.
4. Dépendances.
5. Cooldowns.
6. Événements à venir.
7. Regroupement géographique.
8. Déplacements.
9. Ordonnancement.
10. Recommandations.

Critères :
- objectifs validés simultanément ;
- temps actif, temps de déplacement, temps d'attente ;
- proximité ;
- disponibilité des événements et risque de manquer un événement ;
- prérequis ;
- ressources disponibles.

La valeur d'une activité dépend de la progression réelle qu'elle apporte sur l'ensemble des objectifs actifs, pas seulement du nombre d'objectifs concernés.

Les contraintes strictes sont séparées des préférences. Un événement à heure fixe est une contrainte ; préférer rester sur une carte est une préférence.

`[P]` Fonction de coût : `C = αT + βD + γW + δR`, avec :
- T : temps actif ;
- D : déplacement ;
- W : attente ;
- R : risque de manquer un événement.

Les coefficients sont configurables.

Estimations : temps actif, attente, durée calendaire et temps restant, sous forme de fourchettes avec niveau de confiance.

Explicabilité : chaque recommandation cite ses raisons (objectifs, prérequis, disponibilité, cooldowns, déplacements, regroupements, durée, données utilisées). Le moteur peut aussi expliquer une alternative écartée. Exemple : « Prioritaire : valide deux objectifs, l'événement commence dans 25 min, trois autres objectifs sont sur la même carte. »

## Interface (phase 5) `[P]`
Quatre espaces :
- **Tableau de bord** : progression, objectifs actifs, échéances.
- **Assistant** : recommandations, alternatives, explications, durées.
- **Objectifs** : succès suivis, dépendances, détail, découvertes facultatives.
- **Connaissances** : données du jeu, corrections, observations.

Historique, diagnostics et paramètres sont relégués en espaces secondaires.

## Sources GW2 de référence
- API : https://wiki.guildwars2.com/wiki/API:Main — [achievements](https://wiki.guildwars2.com/wiki/API:2/achievements), [maps](https://wiki.guildwars2.com/wiki/API:2/maps), [worldbosses](https://wiki.guildwars2.com/wiki/API:2/worldbosses)
- Wiki : https://wiki.guildwars2.com/
- Calendrier communautaire : https://gw2timer.com/
