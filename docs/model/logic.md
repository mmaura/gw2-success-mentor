# Logique d'évaluation

## Arbre logique
Structure unique utilisée par trois contextes :

| Contexte | Propriétaire | Feuille |
|---|---|---|
| Composition | `Objective` ou `ObjectiveTier` | référence à un `Objective` enfant |
| Conditions | `Action` | `AtomicCondition` |
| Validation directe | `Objective` ou `ObjectiveTier` | référence à une `ValidationRule` |

Nœud = `LogicGroup(operator: ALL | ANY | AT_LEAST(N), children: 1..*)` ou feuille typée.

**Invariants**
- Le propriétaire a `0..1` racine. Sans racine, il n'y a pas d'arbre. La racine peut être un groupe ou une feuille.
- La racine n'a pas de parent ; tout autre nœud a exactement un parent.
- Aucun nœud n'est partagé entre arbres ou propriétaires.
- `AT_LEAST(N)` : N entier, 1 ≤ N ≤ nombre d'enfants directs ; chaque enfant compte pour un.
- L'arbre est connecté, acyclique, à racine unique. Les groupes s'imbriquent librement.

Exemple : `ALL(A, ANY(B, C))` exige A, et B ou C. `AT_LEAST(2)(A, B, C)` exige deux enfants parmi trois.

## Évaluation à trois états `[V]` (R11)
Valeurs : `TRUE`, `FALSE`, `UNKNOWN`.

| Opérateur | `TRUE` si | `FALSE` si | sinon |
|---|---|---|---|
| `ALL` | tous les enfants sont `TRUE` | un enfant est `FALSE` | `UNKNOWN` |
| `ANY` | un enfant est `TRUE` | tous les enfants sont `FALSE` | `UNKNOWN` |
| `AT_LEAST(N)` | au moins N enfants sont `TRUE` | moins de N enfants sont `TRUE` ou `UNKNOWN` | `UNKNOWN` |

`UNKNOWN` ne satisfait jamais implicitement une condition, ni positive ni négative (R15).

Dans un arbre de validation, une branche `ANY` exprime des méthodes alternatives suffisantes et un groupe `ALL` des preuves cumulatives. Les règles ne sont jamais combinées implicitement.

## `CompletionRule` `[V]` (R10)
`ALL` et `ANY` suivent la table ci-dessus. `EQUIVALENT` :

| Composition et validation directe | Résultat |
|---|---|
| même valeur | cette valeur |
| une valeur `UNKNOWN` par absence d'information, l'autre `TRUE` ou `FALSE` | l'autre valeur |
| une `TRUE`, l'autre `FALSE` | `UNKNOWN`, état de connaissance `CONFLICTING` (R16) |
| composition indéterminée par un enfant `CONFLICTING` | la validation directe si elle est connue (D65) ; sinon `UNKNOWN`, `CONFLICTING` |

## Dimensions de connaissance
Ces quatre dimensions sont indépendantes. Elles qualifient chaque affirmation ou observation.

| Dimension | Question | Valeurs |
|---|---|---|
| État de connaissance | L'information est-elle disponible et cohérente ? | `KNOWN`, `UNKNOWN`, `CONFLICTING` |
| Confiance | Quel crédit accorder à une affirmation connue ? | `VERIFIED`, `PROBABLE`, `ESTIMATED` |
| Provenance | D'où vient l'information ? | `API`, `DOCUMENTATION`, `MANUAL`, `DEDUCTION`, avec source et contexte |
| Fraîcheur | Quand a-t-elle été vérifiée ou observée ? | date/heure ; validité éventuelle (packs : D45 ; compte : D65) |

- `UNKNOWN` est un état de connaissance, pas un niveau de confiance.
- Une donnée `VERIFIED` à sa date peut être périmée aujourd'hui.
- Des observations contradictoires donnent `CONFLICTING` et conservent leurs dates et provenances (R16).
