# Données personnelles, planification, exécution, constat

Données locales au navigateur (I1, I2). Tout fait a une portée explicite (R18). Les cardinalités sont dans `cardinalities.md`.

## Account
Racine des données personnelles d'un compte GW2. Ne contient pas la clé API en clair.

## Character
Appartient à un compte. Il distingue les états et actions propres à chaque personnage, même quand une source ne fournit que des données de compte.

## AvailabilityState
Disponibilité d'une action pour un compte ou un personnage, calculée ou observée à partir des règles, exécutions et observations.
Valeurs : `AVAILABLE`, `UNAVAILABLE`, `UNKNOWN`. La combinaison des contraintes suit R09.

## EventOccurrence
Occurrence temporelle d'une `EventDefinition`, hors catalogue (R13).
Attributs : statut (`PLANNED`, `OBSERVED`, `CANCELLED`), dates planifiées et/ou observées, provenance, fraîcheur, confiance.

## Participation
Relie un compte ou un personnage à une occurrence. Elle porte un statut et peut référencer des observations ou preuves. Elle ne vaut pas validation (R14). États détaillés : Q07.

## ActionPlan
Action proposée ou planifiée, non commencée.
Attributs : action, statut de planification, horaire éventuel, occurrence éventuelle, compte, personnage (obligatoire si la portée d'exécution est `CHARACTER`).

## ActionExecution
Action effectivement commencée ou réalisée (R04).
- États : `STARTED`, `COMPLETED`, `FAILED`, `ABANDONED` (détail : Q07).
- Attributs : action, état, dates, quantité réalisée, compte, personnage (obligatoire si la portée d'exécution est `CHARACTER`), plan d'origine éventuel, provenance, confiance.

## EffectRealization
Assertion qu'un effet s'est produit : ressource consommée ou obtenue, progression, déblocage, disponibilité modifiée.
- Attributs : cible, valeur ou quantité, portée, date de l'effet.
- Liens facultatifs : `TheoreticalEffect` correspondant, `ActionExecution` causale.

Une réalisation peut être directement observée, déduite (preuve dérivée avec prémisses et confiance), ou sans preuve suffisante (R05).

## Observation
Information constatée, sans affirmation de cause ni de capacité à valider.
- Attributs : sujet (compte, personnage, ou non classé), type, valeur, date, provenance, source, fraîcheur, confiance.
- Un événement non identifié reste une observation non classée (R13).
- Déduplication : R20.

## Evidence
Élément qui étaye une assertion. Il cible soit une `ValidationRule`, soit une `EffectRealization`, jamais les deux.

| Mode | Exemple | Références |
|---|---|---|
| `AUTOMATIC` | progression issue de l'API | observation directe |
| `MANUAL` | déclaration du joueur | `0..*` observations ; provenance obligatoire |
| `DERIVED` | déduction | prémisses et règle de déduction déterministe |

- Résultat : `SUFFICIENT`, `INSUFFICIENT`, `INDETERMINATE`.
- Autres attributs : valeur, sujet, date, provenance, confiance.
- Le lien vers une exécution est facultatif (R03).

Les preuves admises sont la référence pour établir l'état d'un objectif.

## ObjectiveState
Projection, pour un objectif ou un palier et un sujet donnés, calculée à partir des preuves admises (stockage : Q04).
- Attributs : progression connue, cible, statut, preuves retenues, date de calcul.
- Statut, selon l'expression d'achèvement (R10) : `TRUE` → `ACHIEVED`, `FALSE` → `INCOMPLETE`, `UNKNOWN` → `UNKNOWN`.
- Une matérialisation ne remplace jamais les preuves et n'empêche jamais le recalcul. L'absence de preuve n'est pas une progression nulle (R15).
