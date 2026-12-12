# Règles métier

`[V]` confirmée par le propriétaire (D06–D11, D27, D28, D37, D39).

| ID | Statut | Règle |
|---|---|---|
| R02 | `[V]` | Une action contribue à `0..*` objectifs. Seule une preuve admise par la `ValidationRule` de l'objectif établit son état. |
| R03 | `[V]` | Une preuve API admise peut valider un objectif sans identifier l'action, l'exécution ou l'occurrence qui l'a produite. |
| R04 | `[V]` | Catalogue, données personnelles et exécution sont distincts. Une action du catalogue, proposée ou planifiée n'est pas une exécution. Seule une action commencée ou réalisée a une `ActionExecution`. Un plan annulé ou expiré ne devient jamais une exécution. |
| R05 | `[V]` | Un effet prévu n'est pas un effet constaté. Une exécution terminée ne prouve ni ses effets ni l'objectif. Une déduction est toujours signalée comme telle. L'absence d'observation ne prouve pas l'absence d'effet. `EffectRealization` est facultative. |
| R06 | `[V]` | Les portées d'exécution, d'effet et de validation sont explicites et peuvent différer. Exemple : action exécutée par un personnage, objectif suivi au compte. |
| R07 | `[V]` | La quantité cible appartient à `ObjectiveTier`, jamais à `Objective` ni à `RepeatPolicy`. Pour un palier de méta-succès, elle est égale au N de `AT_LEAST(N)`. |
| R08 | `[V]` | Toute limite périodique précise la période, l'heure et le fuseau de référence (D44), et la portée. Un cooldown est distinct de la durée d'exécution. |
| R09 | `[V]` | `RepeatPolicy` et `CooldownRule` se cumulent. L'action est disponible si toutes les contraintes le permettent. Si aucune contrainte connue ne bloque mais qu'au moins une est non évaluable, la disponibilité est `UNKNOWN`. |
| R10 | `[V]` | Un objectif à paliers est atteint quand son palier le plus élevé l'est ; il ne porte alors aucune expression d'achèvement propre. Toute autre cible (palier, ou objectif sans palier) a au moins une expression d'achèvement : une composition et/ou une validation directe. Si les deux existent, `CompletionRule` = `ALL` (les deux requises), `ANY` (l'une suffit) ou `EQUIVALENT` (les deux mesurent le même fait, `logic.md`). Sinon, l'expression unique décide. |
| R11 | `[V]` | Les trois types d'arbres (composition, conditions, validation) respectent les invariants et la logique à trois états de `logic.md`. Toute combinaison de règles de validation est explicite. |
| R12 | `[V]` | Le graphe de composition et le graphe de prérequis (actions/objectifs) sont acycliques, y compris dans une branche `ANY`. Le validateur signale le chemin du cycle. Les liens de contribution ou de preuve ne sont pas des dépendances par défaut. |
| R13 | `[V]` | Une `EventOccurrence` est hors catalogue et référence exactement une `EventDefinition`. Un événement non identifié reste une `Observation` non classée jusqu'à son rattachement. Une occurrence `CANCELLED` n'est jamais planifiable. |
| R14 | `[V]` | Une `Participation` ne prouve pas l'achèvement d'un objectif, sauf si une `ValidationRule` admet explicitement la preuve correspondante. |
| R15 | `[V]` | Toute disponibilité, progression ou quantité inconnue reste `UNKNOWN`, jamais zéro, faux ou disponible. |
| R16 | `[V]` | Des preuves contradictoires donnent `CONFLICTING` : l'évaluation reste indéterminée et aucune preuve n'est choisie automatiquement. Le recalcul suit une résolution explicite (D65). |
| R17 | `[V]` | Toute donnée GW2 vérifiable conserve source, provenance, fraîcheur et confiance (I4). Les succès sont recoupés entre API et wiki (D35). |
| R18 | `[V]` | Un enregistrement à portée `CHARACTER` exige un personnage ; un enregistrement à portée `ACCOUNT` n'en exige pas. |
| R19 | `[V]` | Les données partielles sont permises : action sans lieu ni cooldown, preuve sans exécution, occurrence annulée conservée. Une valeur inconnue vaut mieux qu'une valeur inventée. |
| R20 | `[V]` | Les observations identiques issues de synchronisations successives sont dédupliquables. Les changements de valeur ou de provenance restent distinguables (D65). |
| R21 | `[V]` | Une activité fait avancer les objectifs de ses actions incluses et ceux dont l'`ObjectiveMatch` est satisfait. La proposition les classe en deux : ceux du mode en cours (D88) et ceux remplis « en passant ». Comme une contribution (R02), cela ne vaut pas validation ; une activité faite à un horaire est une `Participation` (R14). |
