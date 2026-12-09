# Décisions et questions ouvertes

Source unique des décisions `[V]` et des questions `[O]`. Une décision révisée est remplacée par une nouvelle entrée qui cite l'ancienne.

## Décisions

| ID | Date | Décision | Réf. |
|---|---|---|---|
| D01 | 2026-12-03 | Traitement côté client ; serveur statique uniquement ; aucun backend de comptes ou progressions, aucune base utilisateur distante. | I1 |
| D02 | 2026-12-03 | Clé API GW2 jamais transmise au serveur ni versionnée ; données personnelles locales et supprimables. | I2 |
| D03 | 2026-12-03 | Moteur générique ; contenus GW2 en packs indépendants, versionnés, validables. | I3 |
| D04 | 2026-12-03 | Moteur déterministe et explicable. | I5 |
| D05 | 2026-12-03 | Priorité à la phase 1 (modèle) ; ni interface, ni moteur ou Data Builder complet. | ROADMAP |
| D06 | 2026-12-04 | Achèvement par composition et/ou validation directe ; `CompletionRule` obligatoire si les deux existent. Remplace l'obligation d'une validation directe pour toute cible. | R10 |
| D07 | 2026-12-04 | Logique à trois états commune aux trois types d'arbres. | R11 |
| D08 | 2026-12-04 | Absence d'information = `UNKNOWN` ; preuves contradictoires non départagées automatiquement. | R15, R16 |
| D09 | 2026-12-04 | Une preuve API admise peut valider un objectif sans identifier l'action. | R03 |
| D10 | 2026-12-04 | Portées d'exécution, d'effet et de validation distinctes ; limites de répétition et cooldowns cumulables. | R06, R09 |
| D11 | 2026-12-04 | Événements, occurrences, participations et validations distincts ; cycles invalides même dans une branche `ANY`. | R12–R14 |
| D12 | 2026-12-09 | Documentation organisée en index : un fait = un endroit, statut par tag, budgets de taille. | AGENTS |
| D13 | 2026-12-09 | `WORKFLOW.md` supprimé. | — |
| D14 | 2026-12-09 | Découpage en 5 phases issu de la spécification ; le découpage en 3 phases de l'ancienne architecture est abandonné. | ROADMAP |
| D15 | 2026-12-09 | Services distants (comptes, synchronisation, contributions communautaires, apprentissage statistique) hors périmètre. Toute réintroduction exige une nouvelle décision. | ARCHITECTURE |
| D16 | 2026-12-09 | Identifiants du modèle (entités, énumérations) en anglais ; prose en français. | model/INDEX |
| D17 | 2026-12-09 | Création de ce journal. Les « 39 décisions » citées par l'ancienne architecture ne sont pas traçables ; leur contenu est repris en `[P]`. | ARCHITECTURE |
| D18 | 2026-12-09 | Aucun commit, push ni opération Git destructive sans autorisation explicite du propriétaire. | AGENTS |
| D19 | 2026-12-09 | Exploration des données réelles (API GW2 publique et du compte, wiki) avant la validation des règles (Q01), dans le respect des conditions d'utilisation des sources. Outils versionnés dans `tools/explore/`, identifiés comme exploratoires ; échantillons ignorés par Git ; clé API hors dépôt. | ROADMAP |

## Questions ouvertes

| ID | Question | Contexte |
|---|---|---|
| Q01 | Validation globale du modèle conceptuel. | `model/` |
| Q02 | `ActionPlan` : le personnage est-il obligatoire pour une portée `CHARACTER`, comme pour `ActionExecution` ? | `model/cardinalities.md` |
| Q03 | Représentation physique des arbres logiques et des références typées. | `model/logic.md` |
| Q04 | `ObjectiveState` : projection recalculée, matérialisée ou mixte ? | `model/personal.md` |
| Q05 | Stratégie de déduplication et de conservation des observations. | R20 |
| Q06 | Forme du registre de sources, dates d'expiration, politique de fraîcheur. | `model/logic.md` |
| Q07 | États d'exécution et de participation nécessaires au premier périmètre. | `model/personal.md` |
| Q08 | Convention de fuseau et précision temporelle des calendriers. | R08 |
| Q09 | Mécanisme de déclaration et de traçabilité de la résolution des preuves contradictoires. | R16 |
| Q10 | Format de distribution des packs et validation automatique de leur contenu. | `ARCHITECTURE.md` |
| Q11 | Validation des pistes technologiques. | `ARCHITECTURE.md` |
| Q12 | Permissions API GW2 réellement nécessaires (`account`, `progression` ; `characters` pour l'histoire par personnage, constaté en D19). | `ARCHITECTURE.md` |
| Q13 | Contraintes CORS de l'API GW2 ; l'en-tête `Authorization` déclenche-t-il un préflight ? | `ARCHITECTURE.md` |
| Q14 | Utiliser des subtokens GW2 pour limiter l'exposition de la clé principale ? | `ARCHITECTURE.md` |
| Q15 | Frontières de modules, cycle de vie recommandation/exécution, données obsolètes, rétention des historiques. | `ARCHITECTURE.md` |
| Q16 | Créer un `README.md` de présentation (absent du dépôt) ? | — |
| Q17 | Ajouter un opérateur de seuil (« au moins N enfants ») aux arbres logiques ? Cas réels : paliers de méta, 5 métas « N parmi M », Wintersday 4490 (7 parmi 8). Remet en cause R10 et R11. | `exploration/` |
| Q18 | Composition et validation directe mesurant le même fait : quelle sémantique (ni `ALL` ni `ANY`) ? Désaccord = `CONFLICTING` ? | `exploration/return-to-dragonfall.md` |
| Q19 | Représenter les actions génériques (« n'importe quel nœud, événement ou champion d'une zone ») : `Action` paramétrée ou entité distincte ? | `exploration/return-to-dragonfall.md` |
| Q20 | Ajouter un type de déclenchement d'`EventDefinition` pour un seuil collectif (progression de carte, dons cumulés), non observable par l'API ? | `exploration/return-to-dragonfall.md`, `exploration/wintersday.md` |
| Q21 | Accès à un épisode (`lws4`) non exposé par l'API : `Unlock` déclaré manuellement, déduit d'une étape d'histoire accomplie (preuve positive seule), ou `UNKNOWN` ? | `exploration/return-to-dragonfall.md` |
| Q22 | Les limites quotidiennes portent sur des récompenses et des nœuds, pas sur les actions : `CooldownRule` doit-elle pouvoir cibler un effet ou une ressource ? | `exploration/seasons-of-the-dragons.md` |
| Q23 | Horaires d'événements : adopter une règle cyclique ancrée sur 00:00 UTC (forme de `Widget:Event timer/data.json`) ; source communautaire admissible, et avec quelle confiance ? | `exploration/seasons-of-the-dragons.md` |
| Q24 | Recoupement API ↔ wiki obligatoire pour tout identifiant de pack, identification par ID et jamais par nom ? Cas : ID 9991 inexistant, groupes divergents, homonymie « Winter's Presence ». | `exploration/`, R17 |
| Q25 | Objectifs périodiques (quotidien, hebdomadaire, annuel, répétable) : `RepeatPolicy` sur `Objective`, et `ObjectiveState` par période ? | `exploration/wintersday.md` |
| Q26 | Composition comptant les achèvements successifs d'un objectif périodique (3266, 4487) : comment l'exprimer ? | `exploration/wintersday.md` |
| Q27 | Fenêtre de disponibilité d'un objectif (festival, dates wiki sans heure) et rotation publiée à horizon limité (quotidiens connus la veille) : où les modéliser ? | `exploration/wintersday.md` |
| Q28 | Progression pondérée à poids inconnus (6057, points par activité) : représentable, ou estimation `ESTIMATED` obligatoire ? | `exploration/wintersday.md` |
| Q29 | Fonctionnel : pour un objectif périodique ou répétable, que signifie « le faire » — une fois, à chaque période, jusqu'au maximum ? Choix du joueur ? | `exploration/wintersday.md`, VISION |
