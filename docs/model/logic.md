# Logique d'évaluation

## Arbre logique
Structure unique utilisée par trois contextes :

| Contexte | Propriétaire | Feuille |
|---|---|---|
| Composition | `Objective` | référence à un `Objective` enfant |
| Conditions | `Action` | `AtomicCondition` |
| Validation directe | `Objective` ou `ObjectiveTier` | référence à une `ValidationRule` |

Nœud = `LogicGroup(operator: ALL | ANY, children: 1..*)` ou feuille typée.

**Invariants**
- Le propriétaire a `0..1` racine. Sans racine, il n'y a pas d'arbre. La racine peut être un groupe ou une feuille.
- La racine n'a pas de parent ; tout autre nœud a exactement un parent.
- Aucun nœud n'est partagé entre arbres ou propriétaires.
- L'arbre est connecté, acyclique, à racine unique. Les groupes s'imbriquent librement.

Exemple : `ALL(A, ANY(B, C))` exige A, et B ou C.

## Évaluation à trois états `[V]` (R11)
Valeurs : `TRUE`, `FALSE`, `UNKNOWN`.

| Opérateur | `TRUE` si | `FALSE` si | sinon |
|---|---|---|---|
| `ALL` | tous les enfants sont `TRUE` | un enfant est `FALSE` | `UNKNOWN` |
| `ANY` | un enfant est `TRUE` | tous les enfants sont `FALSE` | `UNKNOWN` |

`UNKNOWN` ne satisfait jamais implicitement une condition, ni positive ni négative (R15).

Dans un arbre de validation, une branche `ANY` exprime des méthodes alternatives suffisantes et un groupe `ALL` des preuves cumulatives. Les règles ne sont jamais combinées implicitement.

## Dimensions de connaissance
Ces quatre dimensions sont indépendantes. Elles qualifient chaque affirmation ou observation.

| Dimension | Question | Valeurs |
|---|---|---|
| État de connaissance | L'information est-elle disponible et cohérente ? | `KNOWN`, `UNKNOWN`, `CONFLICTING` |
| Confiance | Quel crédit accorder à une affirmation connue ? | `VERIFIED`, `PROBABLE`, `ESTIMATED` |
| Provenance | D'où vient l'information ? | `API`, `DOCUMENTATION`, `MANUAL`, `DEDUCTION`, avec source et contexte |
| Fraîcheur | Quand a-t-elle été vérifiée ou observée ? | date/heure ; validité ou expiration éventuelle (Q06) |

- `UNKNOWN` est un état de connaissance, pas un niveau de confiance.
- Une donnée `VERIFIED` à sa date peut être périmée aujourd'hui.
- Des observations contradictoires donnent `CONFLICTING` et conservent leurs dates et provenances (R16).
