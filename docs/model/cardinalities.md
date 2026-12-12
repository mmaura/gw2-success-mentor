# Relations et cardinalités

`1` obligatoire · `0..1` facultatif · `1..*` au moins un · `0..*` zéro ou plusieurs.
La structure interne des arbres (nœuds, parents, partage) est définie dans `logic.md`.

## Catalogue
| Relation | Cardinalité |
|---|---|
| Pack — Objective / Action / Resource / EventDefinition | Un pack contient `0..*` de chaque type ; chaque donnée de catalogue appartient à `1` pack. |
| Objective — ObjectiveTier | `0..*` paliers ; chaque palier appartient à `1` objectif. |
| Objective / ObjectiveTier — racine de composition | `0..1` ; chaque racine appartient à `1` cible. |
| Feuille de composition — Objective enfant | Chaque feuille référence `1` objectif ; un objectif peut être enfant de `0..*` compositions (graphe acyclique, R12). |
| Objective / ObjectiveTier — racine de validation directe | `0..1` ; chaque racine appartient à `1` cible. Au moins une expression d'achèvement par palier et par objectif sans palier ; aucune pour un objectif à paliers (R10). |
| Objective / ObjectiveTier — CompletionRule | `1` si composition et validation directe coexistent, sinon `0`. |
| Feuille de validation — ValidationRule | Chaque feuille référence `1` règle ; une cible peut combiner `1..*` règles. |
| Action — Objective (contribution) | `0..*` dans les deux sens ; la contribution n'est pas une validation (R02). |
| Action — racine de conditions | `0..1` ; chaque racine appartient à `1` action. |
| AtomicCondition — cible | `1` cible compatible avec son type. |
| Action — RepeatPolicy | `1` ; une politique réutilisable peut servir à plusieurs actions. |
| Action — CooldownRule | `0..*` ; chaque règle cible `1` action. |
| Action — TheoreticalEffect | `0..*` ; chaque effet appartient à `1` action et cible une entité typée. |
| Action — Location | `0..1` localisation principale ; une localisation sert à `0..*` actions. |
| Action — EventDefinition | `0..1` ; une définition concerne `0..*` actions. |
| Activity — Action | `0..*` dans les deux sens : une action peut se faire pendant plusieurs activités. |
| Activity — Location / EventDefinition | `0..1` chacune ; une localisation ou une définition sert `0..*` activités. |
| Activity — ActivityTrait | `0..*` ; un trait qualifie `0..*` activités. |
| Objective — ObjectiveMatch | `0..1` ; une condition appartient à `1` objectif. |
| Source — donnée/assertion | `0..*` références par donnée, chacune avec son origine et ses dates. |

## Personnel, planification, constat
| Relation | Cardinalité |
|---|---|
| Account — Character | `0..*` ; chaque personnage appartient à `1` compte. |
| EventDefinition — EventOccurrence | `0..*` ; chaque occurrence identifiée référence `1` définition. Les occurrences ne sont pas des enfants du pack. |
| EventOccurrence — Participation | `0..*` ; chaque participation concerne `1` occurrence et `1` compte ou personnage. |
| Action — ActionPlan | `0..*` ; chaque plan cible `1` action, `1` compte et `0..1` personnage, obligatoire si la portée d'exécution est `CHARACTER`. |
| ActionPlan — EventOccurrence | `0..1` ; une occurrence est liée à `0..*` plans. |
| ActionPlan — ActionExecution | Un plan conduit à `0..1` exécution ; une exécution référence `0..1` plan. |
| Action — ActionExecution | `0..*` ; chaque exécution concerne `1` action, `1` compte et `0..1` personnage, obligatoire si la portée d'exécution est `CHARACTER`. |
| ActionExecution — EffectRealization | `0..*` ; une réalisation référence `0..1` exécution causale. |
| TheoreticalEffect — EffectRealization | `0..*` ; une réalisation référence `0..1` effet théorique. |
| EffectRealization — Observation | `0..*` dans les deux sens ; une observation peut n'être liée à aucune réalisation. |
| EffectRealization — Evidence | `0..*` preuves par réalisation. |
| ValidationRule — Evidence | `0..*` preuves par règle. Chaque preuve cible exactement `1` règle **ou** `1` réalisation. |
| Evidence — Observation | `0..*` ; zéro est permis pour une preuve manuelle directe avec provenance. |
| Evidence — ActionExecution | `0..1`, facultatif (R03). |
| Sujet — Observation | `1` sujet compte ou personnage, ou sujet explicitement non classé. Personnage facultatif pour une portée compte ou non classée. |
| Objective — ObjectiveState | `0..*` selon les sujets ; chaque état vise `1` objectif ou palier et `1` compte ou personnage selon la portée de validation. |
