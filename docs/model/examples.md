# Exemples illustratifs et diagrammes

Ces exemples sont illustratifs et ne constituent pas des données de pack validées (I4).

## 1. Quartz chargé — limite quotidienne
Source : [Place of Power](https://wiki.guildwars2.com/wiki/Place_of_Power). La conversion consomme 25 Quartz à un lieu de pouvoir, une fois par jour et par compte.

- **ObjectiveTier** : 1 Cristal de quartz chargé (cible `1`).
- **Conditions** : `ALL(25 Quartz disponibles, accès à un lieu de pouvoir)`.
- **Action** : conversion, exécution par `CHARACTER`, `RepeatPolicy` `LIMITED` 1/jour par `ACCOUNT`. La règle de reset doit être sourcée dans le pack.
- **TheoreticalEffect** : `RESOURCE` −25 Quartz, `RESOURCE` +1 cristal, `AVAILABILITY` indisponible au compte jusqu'au reset.
- **Constat** : l'inventaire observé est une `Observation`. Une quantité estimée est une `Evidence` `DERIVED`. La possession peut valider l'objectif sans identifier l'action (R03). Le cooldown est calculé depuis une exécution connue, sinon `UNKNOWN`.

## 2. Tequatl — « Above the Waves », cible 10
Source : [Tequatl](https://wiki.guildwars2.com/wiki/Tequatl). Le succès demande de sauter avec succès l'onde de choc 10 fois.

- **ObjectiveTier** : 10 sauts réussis. La cible appartient au palier (R07) ; ce n'est pas « 10 par période ».
- **Action** : sauter l'onde de choc, `UNLIMITED`, exécution par personnage, résultat suivi au compte (R06). Les prérequis sont à vérifier.
- **TheoreticalEffect** : `OBJECTIVE_PROGRESS` +1.
- **Constat** : chaque saut enregistré est une `ActionExecution`. La progression API valide le palier à 10 sans lien avec les exécutions individuelles. Une progression déduite est une `Evidence` `DERIVED` avec prémisses.

## 3. Tequatl — événement programmé
- **EventDefinition** : type, règle horaire, lieu, sources datées. `/v2/worldbosses` ne suffit pas comme calendrier.
- **EventOccurrence** : `PLANNED`, `OBSERVED` ou `CANCELLED`, chacune avec ses horaires, sa provenance et sa fraîcheur.
- **Participation** : lien entre le compte ou personnage et l'occurrence ; ne valide rien seule (R14).
- **Effets** : progression du succès selon son critère ; récompenses seulement si documentées ; aucun cooldown sans source.

## Diagrammes

### Domaines et preuves
```mermaid
flowchart LR
    subgraph Catalogue
        Pack --> Objective --> ObjectiveTier
        Pack --> Action
        Action -. contribue .-> Objective
        Action --> Conditions[Conditions]
        Objective --> Composition[Composition]
        Objective --> ValidationTree[Validation]
        ObjectiveTier --> Composition
        ObjectiveTier --> ValidationTree
        Composition -. feuilles .-> Objective
        ValidationTree -. feuilles .-> ValidationRule
        Action --> RepeatPolicy
        Action --> CooldownRule
        Action --> TheoreticalEffect --> Resource
        Action --> EventDefinition
        Action --> Location
        EventDefinition --> Location
    end
    subgraph Temporel
        EventOccurrence[EventOccurrence PLANNED/OBSERVED/CANCELLED]
    end
    subgraph Personnel
        Account --> Character
        Account --> ActionPlan
        ActionPlan -. peut conduire à .-> ActionExecution
        ActionPlan -. peut cibler .-> EventOccurrence
        ActionExecution --> EffectRealization
        Observation -. constate .-> EffectRealization
        Evidence -. étaye .-> EffectRealization
        Evidence -. repose sur .-> Observation
        EventOccurrence --> Participation
        Evidence --> ObjectiveState
    end
    EventDefinition --> EventOccurrence
    Action --> ActionPlan
    Action --> ActionExecution
    TheoreticalEffect -. correspondance facultative .-> EffectRealization
    ValidationRule --> Evidence
    Objective --> ObjectiveState
```

### Arbres et cycles
```mermaid
flowchart TD
    subgraph Composition
        G[ALL] --> GA[Objective A]
        G --> GY[ANY] --> GB[Objective B]
        GY --> GC[Objective C]
    end
    subgraph Conditions
        A[Action] --> CR[ALL] --> CA[Condition: objectif atteint]
        CR --> CY[ANY] --> CB[Condition: ressource]
        CY --> CC[Condition: déblocage]
    end
    subgraph Validation
        O[Objective] --> VY[ANY] --> VA[Règle: progression API]
        VY --> VM[Règle: preuve manuelle]
    end
    subgraph Prérequis
        D1[Action/Objective] --> D2[Action/Objective] --> D3[Action/Objective]
        D3 -. arc de retour interdit R12 .-> D1
    end
```
