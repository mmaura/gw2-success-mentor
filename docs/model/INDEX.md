# Modèle de données — index

Contrat **conceptuel** : concepts, relations, règles. Il ne fixe ni format, ni base de données, ni framework (D41, D46).
Statut : `[V]` (D40).

## Fichiers
| Fichier | Contenu |
|---|---|
| `logic.md` | Arbres `ALL`/`ANY`/`AT_LEAST`, `CompletionRule`, logique à trois états, dimensions de connaissance |
| `catalogue.md` | Entités du catalogue versionné |
| `personal.md` | Données personnelles, planification, exécution, constat |
| `rules.md` | Règles métier R02–R20 |
| `cardinalities.md` | Relations et cardinalités (source unique) |
| `examples.md` | Exemples GW2 illustratifs et diagrammes (lecture facultative) |

## Domaines
1. **Catalogue** (versionné, dans un pack) : ce qui est possible et attendu.
2. **Données personnelles** (locales) : compte, personnages, faits connus.
3. **Planification, exécution, constat** (locales) : ce qui est prévu, fait, observé, prouvé.

## Entités
| Entité | Domaine | Rôle | Fichier |
|---|---|---|---|
| `Pack` | Catalogue | Ensemble distribuable de contenus | catalogue |
| `Objective` | Catalogue | Résultat à atteindre (succès, méta-succès, collection…) | catalogue |
| `ObjectiveTier` | Catalogue | Seuil quantifié d'un objectif | catalogue |
| `Activity` | Catalogue | Ce que le joueur fait en jeu ; réunit des actions (D87) | catalogue |
| `ActivityTrait` / `ObjectiveMatch` | Catalogue | Ce qu'on fait dans une activité / activités qui font avancer un objectif générique | catalogue |
| `Action` | Catalogue | Geste précis qui fait avancer un objectif | catalogue |
| `AtomicCondition` | Catalogue | Feuille d'un arbre de conditions d'action | catalogue |
| `RepeatPolicy` | Catalogue | Répétitions autorisées d'une action | catalogue |
| `CooldownRule` | Catalogue | Règle statique de recharge | catalogue |
| `TheoreticalEffect` | Catalogue | Effet prévu d'une action | catalogue |
| `Resource` / `Unlock` | Catalogue | Élément quantifiable / accès ou capacité | catalogue |
| `EventDefinition` | Catalogue | Sorte d'événement | catalogue |
| `Location` | Catalogue | Lieu | catalogue |
| `ValidationRule` | Catalogue | Preuve admissible pour un objectif ou un palier | catalogue |
| `Source` | Transverse | Origine d'une donnée | catalogue |
| `Account` / `Character` | Personnel | Racine des données personnelles / personnage | personal |
| `AvailabilityState` | Personnel | Disponibilité calculée ou observée | personal |
| `EventOccurrence` | Temporel | Occurrence planifiée, observée ou annulée | personal |
| `Participation` | Personnel | Lien entre un sujet et une occurrence | personal |
| `ActionPlan` | Planification | Action proposée ou planifiée | personal |
| `ActionExecution` | Exécution | Action commencée ou réalisée | personal |
| `EffectRealization` | Constat | Assertion qu'un effet s'est produit | personal |
| `Observation` | Constat | Information constatée | personal |
| `Evidence` | Constat | Élément qui étaye une assertion | personal |
| `ObjectiveState` | Constat | Projection de l'état d'un objectif | personal |

## Distinctions fondamentales
| Ne pas confondre | Règle |
|---|---|
| Action contribuant à un objectif ≠ validation de l'objectif | R02 |
| `ActionPlan` ≠ `ActionExecution` | R04 |
| `TheoreticalEffect` ≠ `EffectRealization` ≠ `Observation` ≠ `Evidence` | R05 |
| Observation directe ≠ déduction (preuve dérivée) | R05 |
| Portée d'exécution ≠ portée d'effet ≠ portée de validation | R06 |
| Quantité cible ≠ politique de répétition | R07 |
| Cooldown ≠ durée d'exécution ; `CooldownRule` ≠ `AvailabilityState` | R08 |
| `EventDefinition` ≠ `EventOccurrence` ≠ `Participation` ≠ validation | R13, R14 |
| `UNKNOWN` ≠ faux, zéro ou disponible | R15 |
| `Activity` (ce qu'on fait) ≠ `Objective` (ce qui se remplit) ; méta-événement ≠ méta-succès | D87, R21 |
| Identité d'une source ≠ fraîcheur ou confiance de l'affirmation | `logic.md` |

## Glossaire FR → identifiant (D16)
Activité `Activity` · Trait d'activité `ActivityTrait` · Condition d'objectif générique `ObjectiveMatch` · Objectif `Objective` · Palier `ObjectiveTier` · Règle d'achèvement `CompletionRule` · Politique de répétition `RepeatPolicy` ·
Règle de cooldown `CooldownRule` · Effet théorique `TheoreticalEffect` · Déblocage `Unlock` · Localisation `Location` ·
Règle de validation `ValidationRule` · Compte `Account` · Personnage `Character` · Preuve `Evidence` · État d'objectif `ObjectiveState` ·
Portée `Scope` (`ACCOUNT`, `CHARACTER`).
