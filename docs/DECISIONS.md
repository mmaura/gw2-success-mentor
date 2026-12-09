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
| Q12 | Permissions API GW2 réellement nécessaires (`account`, `progression` envisagées). | `ARCHITECTURE.md` |
| Q13 | Contraintes CORS de l'API GW2 ; l'en-tête `Authorization` déclenche-t-il un préflight ? | `ARCHITECTURE.md` |
| Q14 | Utiliser des subtokens GW2 pour limiter l'exposition de la clé principale ? | `ARCHITECTURE.md` |
| Q15 | Frontières de modules, cycle de vie recommandation/exécution, données obsolètes, rétention des historiques. | `ARCHITECTURE.md` |
| Q16 | Créer un `README.md` de présentation (absent du dépôt) ? | — |
