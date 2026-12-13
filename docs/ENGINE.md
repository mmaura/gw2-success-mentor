# Moteur de planification — conception

Statut : `[V]` (D62–D66). Chiffres mesurés le 2026-12-11 sur le pack *Saisons des dragons* (294 objectifs, 312 actions).

## 1. Principe
Une fonction pure : mêmes entrées, même résultat (I5). Elle ne lit ni l'horloge, ni le réseau, ni le stockage : l'heure lui est donnée.

| Entrées | Sorties |
|---|---|
| Contenu du pack | État de chaque objectif |
| Faits du compte : dernière lecture de l'API, déclarations du joueur, réalisations | **Une** prochaine action, et ce qui se fait au même endroit |
| Contexte : heure, personnage, lieu courant | Deux alternatives au plus |
| Objectifs actifs, refus en cours | **Une** question au plus (§4) |
| | Les raisons, et la raison d'écarter chaque autre action |

Pas de planning complet de session : le moteur choisit la prochaine action et recalcule après chaque changement (VISION, « Sessions »).

## 2. Étapes
1. **Déduire** les accès que la progression prouve (§4).
2. **Évaluer** les objectifs actifs (trois états, R10, R11). Un objectif périodique lu avant sa remise compte zéro (D81).
3. **Retenir les actions utiles** : celles qui font avancer un sous-succès non achevé d'un objectif actif, d'un favori, ou d'un périodique au programme qui rapporte selon le but (D81). Un élément déjà obtenu (D50) ne compte plus. Un méta-succès à N parmi M achevé n'apporte plus rien.
4. **Classer** chaque action utile (§3).
5. **Choisir** (§5), puis **expliquer** (§6).

Un objectif « 30 récoltes » donne une seule proposition portant la quantité restante, pas trente.

## 3. Les quatre classes d'action
| Classe | Situation | Traitement |
|---|---|---|
| `READY` | Tout est connu et favorable. | Proposée. |
| `UNCERTAIN` | Accès connus, mais action sans guide, événement `VARIABLE`, limite périodique sans réalisation connue (`UNKNOWN`), programme du jour inconnu (D81), ou festival au jour d'ouverture ou de fermeture (D83). | Proposée **avec réserve** (« à vérifier sur place »), après les `READY` du même lieu. |
| `TO_CONFIRM` | Un accès est `UNKNOWN`. | Jamais proposée ; alimente la question (§4). |
| `BLOCKED` | Une condition est fausse, l'événement est fermé, la limite est atteinte, le périodique n'est pas au programme, ou son festival est désactivé (D83). | Écartée, avec la raison et l'heure de retour si elle est connue. |

R15 est respectée : une réserve est affichée, jamais passée sous silence.

## 4. Accès inconnus
Constat : toute action utile dépend d'au moins un fait que le joueur n'a pas encore donné. Sans mécanisme, un compte vierge ne reçoit **aucune** proposition.

- **Déduction.** Si un objectif a progressé et que *toutes* les actions qui y contribuent exigent un même accès, cet accès est acquis (`DEDUCTION`, `PROBABLE`, corrigeable). Généralise D33. Réservée aux accès de portée compte : la progression ne dit pas quel personnage l'a faite.
- **Réalisation.** Une action terminée par un personnage prouve les accès qu'elle exigeait et ouvre ceux qu'elle déclare. Une étape d'histoire listée par l'API compte comme telle (D68).
- **Question.** Le moteur pose celle qui libère le plus d'actions. Réponses : oui, non, plus tard. Les étapes d'un même épisode font une seule question (D68).

| Compte vierge | Actions dont les accès sont connus |
|---|---|
| 0 réponse | 0 sur 259 |
| 3 réponses | 31 |
| 10 réponses | 92 |

Sur le compte d'essai, en partie avancé, la déduction seule en donne 73 sur 210 utiles, sans aucune question.

## 5. Choix de la prochaine action
**Sans durée ni distance sourcées, la fonction `C = αT + βD + γW + δR` n'est pas calculable** (I4). À la place, des critères appliqués dans l'ordre, chacun ne départageant que les ex æquo du précédent. Les favoris forment le critère 0 (`CLIENT.md` §4) ; l'application y place les objectifs du mode (D88) et leur rang (`Context.priority`). Une action choisie par le joueur passe avant tout, tant qu'elle reste faisable.

**Ordre des critères (D99)** : favori ; occasions avant la remise ; rang du mode ; but ; certitude (`READY` avant `UNCERTAIN`) ; en passant ; puis ceux du tableau. **Occasions** : pour un favori périodique qu'aucune action faisable sans horaire ne remplace, somme des fenêtres, d'ici sa remise, des événements qui le servent (`BEFORE_RESET`). Une action sans guide, sans lieu ni événement ne remplace pas un événement et n'est proposée que si rien d'autre ne sert l'objectif.

**En passant (D87)**, après le but et la certitude : à priorité et gain égaux, l'action qui fait avancer le plus d'objectifs hors des favoris (`ActionState.passing` ; sans favori, tous ceux qu'elle fait avancer). La proposition les cite (`IN_PASSING`). Un festival désactivé par le joueur (`Context.festivalsOff`) n'est pas proposé d'office.

**But du joueur (D78)**, critère 0 bis, après les favoris. Le contenu donne à chaque palier des valeurs nommées (`values`) ; le but en désigne une. Tant qu'une action faisable sert le but, la prochaine le sert, quitte à changer de lieu ; sinon, choix habituel, signalé. Dans un lieu et entre lieux, le gain départage avant les autres critères : d'abord le gain immédiat (points), ou le plus gros gain à la clé (or). Sans guide, seule la prochaine étape compte comme immédiate. Le dernier membre d'un méta-succès rapporte aussi le gain du méta-succès. Un événement qui ouvre ailleurs ne l'emporte qu'à gain égal.

**Lieu** = carte de l'action ; à défaut (77 étapes d'histoire), son méta-succès. Le lieu courant est celui de la dernière action choisie, modifiable par le joueur : l'API ne donne pas sa position.

| Ordre | Critère |
|---|---|
| 1 | Événement irremplaçable d'un favori périodique avant sa remise (D99), où qu'il soit, ouvert ou ouvrant dans les 10 min : le moins d'occasions, puis ouvert, puis la fermeture ou l'ouverture la plus proche |
| 2 | Événement irremplaçable (D69) du lieu courant, ouvert ou ouvrant dans les 10 min (réglable) |
| 3 | Autre action du lieu courant |
| 4 | Sinon, changer de lieu : celui d'un événement irremplaçable ouvert ou ouvrant bientôt, puis celui du méta-succès le plus proche de son achèvement |
| 5 | Dans le lieu : critères ci-dessus ; puis le plus de sous-succès achevés ; puis le plus d'actions débloquées ; puis action complète avant action sans lieu précis |
| 6 | Identifiant (pour que le résultat soit toujours le même) |

**Les événements ne passent pas avant le lieu courant**, sauf avant une remise (ligne 1). Les 12 événements à horaire reviennent toutes les 2 h : en manquer un coûte peu. Avec une priorité absolue, un événement serait à saisir 73 % du temps sur un compte vierge : le joueur changerait sans cesse de carte. L'événement d'une autre carte apparaît en alternative.

**Refus** : l'action est écartée jusqu'à la fin de la session, ou de l'occurrence pour un événement ; le joueur peut l'annuler.

## 6. Explication
Codes de raison (D43), jamais de phrase dans le moteur. Chacun porte les données qui l'ont produit.

| Famille | Codes |
|---|---|
| Pourquoi celle-ci | `FOR_FAVORITES`, `FOR_GOAL`, `CHOSEN`, `SAME_PLACE`, `EVENT_SOON`, `EVENT_OPEN`, `BEFORE_RESET`, `COMPLETES_OBJECTIVES`, `ADVANCES_OBJECTIVES`, `UNLOCKS_ACTIONS`, `NEAREST_META` |
| Réserves | `NO_GUIDE`, `EVENT_VARIABLE`, `LIMIT_UNKNOWN`, `SCHEDULE_PROBABLE`, `ACCESS_DEDUCED`, `PLACE_UNKNOWN` |
| Pourquoi pas celle-là | `ACCESS_UNKNOWN`, `ACCESS_MISSING`, `OBJECTIVE_REQUIRED`, `OBJECTIVE_UNKNOWN`, `AWAITING_CONFIRMATION`, `EVENT_CLOSED`, `LIMIT_REACHED`, `REFUSED`, `NOT_FAVORITE`, `NOT_GOAL`, `OTHER_PLACE`, `RANKED_AFTER` (avec le critère qui départage) |

Aucune durée affichée, sauf les fenêtres d'événement.

## 7. Exemple
Joueur à la Frontière de Bjora (carte 1343), 18:58 UTC, accès connus, rien de fait :

| Résultat | Contenu | Raisons |
|---|---|---|
| Action | Vaincre Drakkar (fenêtre 19:05–19:40) | `SAME_PLACE`, `EVENT_SOON`, réserve `SCHEDULE_PROBABLE` |
| Au même endroit | Plantes (15) et bois (30), en attendant | `SAME_PLACE` |
| Alternative | Terrasser Sulypix (méta-événement *Les flaques d'huile*, carte 1310), ouvert jusqu'à 19:00 | `EVENT_OPEN`, écartée : `OTHER_PLACE` |

## 8. Données du compte
| Sujet | Règle |
|---|---|
| État des objectifs | Recalculé à chaque fois, jamais stocké. |
| Observations (R20) | Une ligne par **changement** de valeur (première et dernière lecture) ; une lecture identique met à jour la date. Seulement pour les objectifs suivis. Effaçable par le joueur. |
| Fraîcheur | Pas d'expiration : date affichée. Même source, dates différentes : la plus récente l'emporte, c'est une évolution et non une contradiction. Une contradiction n'existe qu'au sein d'une même lecture, après une relecture de contrôle ; elle ne bloque que l'objectif concerné. |
| Exécutions | `STARTED`, `COMPLETED`, `ABANDONED` (un échec équivaut à un abandon). Pas de `Participation` : aucun objectif du pack n'en dépend. |
| Contradictions (R16) | Le joueur tranche ; son choix est daté (`MANUAL`) et tombe dès que l'API change de valeur. |

« C'est fait » ne valide rien (R05) : l'action n'est plus proposée, l'objectif est « en attente de confirmation ». Si la lecture suivante ne confirme pas, le joueur est interrogé.

## 9. Technique
- **Langage** : TypeScript strict, aucune dépendance à l'exécution ; tests avec l'outil intégré à Node. Le moteur doit tourner dans le navigateur (I1), donc pas en Python. OR-Tools écarté : sans durées, il n'a rien à optimiser.
- **Modules** : `engine/` ne dépend de rien ; `client/` l'appelle. Une recommandation n'est pas stockée ; seuls le sont les refus, les déclarations et les réalisations.
- **Tests** : un cas par règle et par classe ; scénarios sur le pack réel ; déterminisme ; et un invariant : tout objectif inachevé a une action proposable ou une raison de blocage.

## 10. Manques du pack pour le moteur
| Manque | Effet |
|---|---|
| 33 étapes d'histoire sur 77 suivent une étape absente du pack, ou un autre contenu. | Le joueur doit confirmer leur accès. |
