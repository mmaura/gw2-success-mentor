# Règles métier

`[V]` confirmée par le propriétaire (D06–D11) · `[P]` proposée, en attente de Q01.

| ID | Statut | Règle |
|---|---|---|
| R01 | `[P]` | Catalogue (règles attendues), données personnelles (faits) et exécution (ce qui a été fait) sont distincts. Une action du catalogue n'est pas réputée réalisée. |
| R02 | `[P]` | Une action contribue à `0..*` objectifs. Seule une preuve admise par la `ValidationRule` de l'objectif établit son état. |
| R03 | `[V]` | Une preuve API admise peut valider un objectif sans identifier l'action, l'exécution ou l'occurrence qui l'a produite. |
| R04 | `[P]` | Une action proposée ou planifiée n'est pas une exécution. Seule une action commencée ou réalisée a une `ActionExecution`. Un plan annulé ou expiré ne devient jamais une exécution. |
| R05 | `[P]` | Chaîne : `TheoreticalEffect` → `ActionExecution` éventuelle → `EffectRealization` → `Observation` directe et/ou `Evidence` dérivée. Une exécution terminée ne prouve ni les effets ni la validation. Une observation brute ne devient pas automatiquement une réalisation. Une déduction n'est jamais présentée comme une observation. L'absence d'observation ne prouve pas l'absence d'effet. |
| R06 | `[V]` | Les portées d'exécution, d'effet et de validation sont explicites et peuvent différer. Exemple : action exécutée par un personnage, objectif suivi au compte. |
| R07 | `[P]` | La quantité cible appartient à `Objective` ou `ObjectiveTier`, jamais à `RepeatPolicy`. |
| R08 | `[P]` | Toute limite périodique précise la période, l'heure et le fuseau de référence (Q08), et la portée. Un cooldown est distinct de la durée d'exécution. |
| R09 | `[V]` | `RepeatPolicy` et `CooldownRule` se cumulent. L'action est disponible si toutes les contraintes le permettent. Si aucune contrainte connue ne bloque mais qu'au moins une est non évaluable, la disponibilité est `UNKNOWN`. |
| R10 | `[V]` | Toute cible à évaluer a au moins une expression d'achèvement. Un objectif a une composition et/ou une validation directe. Si les deux existent, `CompletionRule` = `ALL` (les deux requises) ou `ANY` (l'une suffit). Sinon, l'expression unique décide. Un palier n'a qu'une validation directe. |
| R11 | `[V]` | Les trois types d'arbres (composition, conditions, validation) respectent les invariants et la logique à trois états de `logic.md`. Toute combinaison de règles de validation est explicite. |
| R12 | `[V]` | Le graphe de composition et le graphe de prérequis (actions/objectifs) sont acycliques, y compris dans une branche `ANY`. Le validateur signale le chemin du cycle. Les liens de contribution ou de preuve ne sont pas des dépendances par défaut. |
| R13 | `[V]` | Une `EventOccurrence` est hors catalogue et référence exactement une `EventDefinition`. Un événement non identifié reste une `Observation` non classée jusqu'à son rattachement. Une occurrence `CANCELLED` n'est jamais planifiable. |
| R14 | `[V]` | Une `Participation` ne prouve pas l'achèvement d'un objectif, sauf si une `ValidationRule` admet explicitement la preuve correspondante. |
| R15 | `[V]` | Toute disponibilité, progression ou quantité inconnue reste `UNKNOWN`, jamais zéro, faux ou disponible. |
| R16 | `[V]` | Des preuves contradictoires donnent `CONFLICTING` : l'évaluation reste indéterminée et aucune preuve n'est choisie automatiquement. Le recalcul suit une résolution explicite (Q09). |
| R17 | `[P]` | Toute donnée GW2 vérifiable conserve source, provenance, fraîcheur et confiance (I4). |
| R18 | `[P]` | Un enregistrement à portée `CHARACTER` exige un personnage ; un enregistrement à portée `ACCOUNT` n'en exige pas. |
| R19 | `[P]` | Les données partielles sont permises : action sans lieu ni cooldown, preuve sans exécution, occurrence annulée conservée. Une valeur inconnue vaut mieux qu'une valeur inventée. |
| R20 | `[P]` | Les observations identiques issues de synchronisations successives sont dédupliquables. Les changements de valeur ou de provenance restent distinguables (Q05). |
