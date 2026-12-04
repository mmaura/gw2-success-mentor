# Modèle de données universel

## 1. Objet et portée

Ce document formalise le contrat conceptuel des données de GW2 Success Mentor. Il décrit les concepts, leurs responsabilités, leurs relations et les règles qui les relient. Il ne prescrit ni format de sérialisation, ni base de données, ni framework, ni architecture logicielle.

Le modèle doit accueillir différents contenus Guild Wars 2 sans introduire leurs règles particulières dans le moteur. Les données de catalogue sont versionnées et vérifiables. Les données personnelles restent locales au navigateur. Les exemples ci-dessous illustrent le contrat ; ils ne constituent pas un référentiel GW2 validé.

## 2. Séparation des domaines

Le modèle distingue trois domaines :

1. **Catalogue** : les objectifs visés, les actions possibles, leurs conditions et effets attendus, ainsi que les règles de preuve, de répétition, de temps et de localisation.
2. **Données personnelles** : le compte GW2 local, ses personnages et les faits connus à leur sujet.
3. **Planification, exécution et constat** : les actions planifiées, les actions effectivement tentées/réalisées, les effets déclarés comme produits, les observations et les preuves.

Les règles du catalogue ne sont pas des faits personnels. Une action définie dans le catalogue n’est pas réputée réalisée ; un effet théorique n’est pas réputé produit ; une absence d’observation n’équivaut pas à une valeur nulle.

## 3. Entités du catalogue

Les cardinalités de cette section sont précisées dans la section 7. Les attributs sont essentiels au contrat conceptuel ; leur représentation technique reste à choisir.

### 3.1 Pack

Regroupe un ensemble cohérent de contenus distribuables.

Attributs essentiels : identifiant stable, nom, version, périmètre, langue éventuelle, date de publication et références de sources.

Un pack contient des objectifs, des actions et les données de référence utilisées par ces éléments. Exemple illustratif : un pack de progression consacré à *Saisons des dragons*.

### 3.2 Objectif et palier

Un **Objectif** est un résultat à atteindre : succès, méta-succès, collection ou objectif de progression.

Attributs essentiels : identifiant, nom, description, catégorie, portée de validation (compte ou personnage) et règle d’achèvement. Un objectif peut être composé d’autres objectifs au moyen d’un arbre logique : groupes `ALL`/`ANY` imbriqués et feuilles qui référencent un objectif enfant. Exemple : `ALL(A, ANY(B, C))` exige A et l’un de B ou C.

La composition des objectifs utilise le même principe structurel d’arbre logique que les conditions d’action, mais dans un contexte distinct : ses feuilles désignent des objectifs, pas des conditions de disponibilité. Un objectif sans composition n’a pas de racine. Les références d’objectif enfant doivent former un graphe acyclique.

Un objectif à évaluer possède au moins une des deux expressions d’achèvement suivantes : une composition par objectifs enfants et une validation directe à partir de preuves. Chacune est facultative séparément. Si les deux existent, l’objectif précise leur combinaison : `ALL` exige que les deux expressions soient satisfaites ; `ANY` permet à l’une ou l’autre de suffire. Si une seule expression existe, elle détermine seule l’achèvement. La règle de combinaison est définie pour chaque objectif concerné et n’est requise que lorsque les deux expressions existent.

Un **Palier d’objectif** porte un seuil quantifié : quantité cible, unité ou fait compté, et règle de progression. La quantité cible appartient à l’objectif ou au palier, jamais à la politique de répétition d’une action.

Exemple : un succès peut exiger dix occurrences d’un fait donné. Le modèle distingue le résultat visé de l’activité qui produit éventuellement chaque occurrence.

### 3.3 Action

Une **Action** représente une activité réalisable par le joueur : participer à un événement, récolter, fabriquer, explorer, acheter ou terminer une instance.

Attributs essentiels : identifiant, description, type, durée estimée, portée d’exécution, politique de répétition, conditions, effets théoriques, lieu ou événement associé et références de vérification.

La portée d’exécution est distincte de la portée de validation. Une action peut être exécutée par un personnage tandis que le résultat contribue à un objectif suivi au compte.

Une action peut contribuer à plusieurs objectifs. Cette relation ne signifie pas que son exécution suffit toujours à les valider : les règles de preuve de chaque objectif s’appliquent séparément.

### 3.4 Conditions et groupes logiques

Une action peut avoir zéro ou une **racine de conditions**. Si elle existe, la racine peut être un groupe logique ou une condition atomique. Elle constitue un arbre composé de :

- **Groupes logiques** avec opérateur `ALL` ou `ANY` et un ou plusieurs enfants ;
- **Conditions atomiques** portant sur un fait, par exemple un objectif atteint, une ressource disponible, un déblocage acquis, un cooldown ou la disponibilité d’un événement.

Les groupes peuvent être imbriqués librement. Exemple : `ALL(A, ANY(B, C))` signifie que A et au moins l’une des conditions B ou C sont nécessaires. La racine n’a pas de parent ; chaque autre nœud possède exactement un parent. Un nœud appartient à un seul arbre et ne peut pas être partagé entre plusieurs actions. Chaque groupe a au moins un enfant. L’arbre doit être connecté, sans cycle et avec une seule racine.

Une condition atomique référence une cible typée et précise sa portée ainsi que le traitement d’une valeur inconnue. Une information `UNKNOWN` ne satisfait pas implicitement une condition positive ou négative. Les groupes utilisent une logique à trois états : `ALL` vaut faux dès qu’un enfant est faux, vrai si tous les enfants sont vrais et inconnu sinon ; `ANY` vaut vrai dès qu’un enfant est vrai, faux si tous les enfants sont faux et inconnu sinon. Cette sémantique s’applique aussi aux arbres de composition d’objectifs et de validation des preuves.

### 3.5 Politique de répétition

Chaque action possède une politique indiquant si elle est :

- `UNIQUE` ;
- `ILLIMITÉE` selon le contenu connu ;
- `LIMITÉE` à N réalisations par période.

La politique précise aussi sa portée (`COMPTE` ou `PERSONNAGE`) et, si nécessaire, la période et sa règle de réinitialisation. La limite, le périmètre et la fréquence sont des dimensions distinctes. Une action limitée quotidiennement par compte, par exemple, n’est pas équivalente à une action limitée quotidiennement par personnage.

La politique décrit ce qui est autorisé ou disponible selon le catalogue. Les réalisations effectivement enregistrées relèvent des données d’exécution.

### 3.6 Règle de cooldown et disponibilité

Une **Règle de cooldown** décrit une règle statique : déclencheur, durée ou période, heure de référence, fuseau éventuel, portée et source. Elle est distincte de la durée d’exécution de l’action.

L’**État de disponibilité** d’un compte ou d’un personnage est une valeur calculée ou observée à partir des règles, exécutions et observations. Il peut être disponible, indisponible ou inconnu. La règle ne garantit pas que l’état courant soit connu.

La politique de répétition et les règles de cooldown sont des contraintes distinctes et peuvent s’appliquer simultanément à une action. Dans ce cas, l’action est disponible seulement si chacune des contraintes applicables le permet. Si aucune contrainte connue ne la bloque mais qu’au moins une ne peut pas être évaluée, la disponibilité reste inconnue.

### 3.7 Effet théorique

Un **Effet théorique** décrit ce que le catalogue prévoit qu’une action produise. Ses catégories sont :

- `RESOURCE` : consommation ou production d’une ressource ;
- `OBJECTIVE_PROGRESS` : progression d’un objectif ou d’un palier ;
- `UNLOCK` : acquisition d’un déblocage ;
- `AVAILABILITY` : modification d’une disponibilité ou déclenchement d’un cooldown.

Attributs essentiels : catégorie, cible, quantité ou règle, portée et conditions d’application éventuelles. Une action peut avoir zéro ou plusieurs effets théoriques.

Un effet théorique n’est ni une exécution, ni un effet réel, ni une observation, ni une preuve.

### 3.8 Ressource et déblocage

Une **Ressource** est un élément quantifiable requis, consommé ou produit. Attributs : identifiant interne, type, nom, unité ou règle de comptage, et référence externe vérifiée si elle existe.

Un **Déblocage** est un accès ou une capacité pouvant être requis ou accordé. Attributs : identifiant, description, portée et méthode de vérification.

Les conditions peuvent référencer ces entités ; les effets théoriques et réels peuvent les cibler. Une quantité possédée par le joueur reste un fait personnel, pas un attribut de catalogue.

### 3.9 Définition d’événement et occurrence

Une **EventDefinition** appartient au catalogue versionné et décrit une sorte d’événement : type de disponibilité (horaire, récurrent, déclenché par les joueurs ou variable), règle horaire éventuelle, durée estimée, marge d’arrivée, prérequis, lieu et sources.

Les occurrences temporelles et la participation personnelle sont décrites dans la section 4. Elles ne sont pas incluses dans le catalogue versionné.

### 3.10 Localisation

Une **Localisation** décrit un lieu : référence de carte, coordonnées avec repère et unités, waypoint vérifié, zone, informations de trajet et durée de déplacement estimée. Une action non géographique n’a pas à avoir de localisation.

Les identifiants de carte, coordonnées et waypoints doivent être vérifiés. Une localisation partielle ou inconnue est préférable à une valeur inventée.

### 3.11 Règle de validation

Une **Règle de validation** décrit quelle preuve permet de conclure qu’un objectif ou un palier est atteint. Attributs : type de preuve attendue, source admissible, critère, portée, traitement des données absentes et confiance.

Une cible qui doit être évaluée peut posséder une expression de validation directe composée de règles atomiques dans un arbre `ALL`/`ANY`, selon le même principe structurel que les autres arbres logiques. Si elle existe, sa racine peut être une règle atomique ou un groupe. Les règles ne sont jamais combinées implicitement : toute cible ayant plusieurs règles doit préciser leur combinaison. Une branche `ANY` exprime des méthodes alternatives suffisantes ; un groupe `ALL` exprime les preuves cumulatives nécessaires. Pour un objectif, cette expression peut constituer seule la règle d’achèvement ou se combiner avec sa composition par objectifs enfants, selon la règle décrite en section 3.2. Un palier n’a pas de composition par objectifs enfants ; il est évalué par sa validation directe.

Une preuve issue de l’API peut valider un objectif sans identifier l’action qui a produit la progression. La règle décrit la suffisance de la preuve, pas nécessairement la causalité.

### 3.12 Source

Une **Source** décrit l’origine d’une donnée : référence, type (API, documentation, saisie, déduction), date de vérification ou d’observation, provenance et, si utile, conditions d’accès. La fraîcheur et la confiance sont portées par l’affirmation ou l’observation concernée ; elles ne se confondent pas avec l’identité de la source.

## 4. Entités d’exécution et données personnelles

### 4.1 Compte et personnage

Un **Compte GW2 local** constitue la racine des données personnelles du compte. Il ne contient pas la clé API en clair dans le modèle conceptuel.

Un **Personnage** appartient à un compte et permet de distinguer les états et actions propres à chaque personnage. Cette distinction existe dès le modèle, même si certaines sources ne fournissent que des données au niveau du compte.

Tout fait personnel a une portée explicite : compte ou personnage. Un enregistrement à portée personnage exige un personnage ; un enregistrement à portée compte n’en exige pas.

### 4.2 Occurrence d’événement et participation

Une **EventOccurrence** est une donnée temporelle, pas une donnée statique du catalogue. Elle représente une occurrence particulière planifiée ou constatée et rattachée à une `EventDefinition` : statut (`PLANNED`, `OBSERVED`, `CANCELLED`), dates planifiées et/ou observées, provenance, fraîcheur et confiance. Une annulation reste représentée comme telle et ne doit pas être planifiée comme une occasion disponible.

Un événement observé mais non identifié reste une **Observation** non classée. Il ne devient une `EventOccurrence` que lorsqu’il peut être rattaché à une `EventDefinition`.

Une **Participation** est une donnée personnelle qui relie un compte ou un personnage à une occurrence. Elle peut préciser un statut et référencer des observations ou preuves. Une participation n’est pas, à elle seule, la preuve de validation d’un objectif.

### 4.3 Planification d’action et exécution

Une **ActionPlan** représente une action proposée ou planifiée, sans affirmer qu’elle a été commencée. Elle porte l’action visée, son statut de planification, l’horaire éventuel, le compte et le personnage éventuel. Une planification annulée ou expirée ne devient pas une exécution.

Une **ActionExecution** représente une action effectivement commencée ou réalisée. Ses états sont `STARTED`, `COMPLETED`, `FAILED` ou `ABANDONED` ; une action seulement proposée ou planifiée n’est jamais une exécution. Attributs : action, état, dates pertinentes, quantité réalisée, compte, personnage éventuel, provenance et confiance.

Une action planifiée peut conduire à zéro ou une exécution connue. Une exécution peut aussi être enregistrée sans plan préalable. Le fait qu’une exécution soit terminée ne prouve pas automatiquement que tous les effets théoriques se sont produits ni qu’un objectif est validé.

### 4.4 Réalisation d’effet, observation et déduction

Une **EffectRealization** est une assertion qu’un effet s’est effectivement produit : ressource consommée/obtenue, progression attribuée, déblocage acquis ou disponibilité modifiée. Elle porte sa cible, sa valeur ou quantité, sa portée et la date à laquelle l’effet est situé. Elle peut référencer l’effet théorique correspondant, mais ce lien est facultatif. L’exécution causale est également facultative si elle est inconnue.

Trois notions restent distinctes :

- **Effet produit** : le fait du jeu représenté par `EffectRealization` ;
- **Effet observé** : une `Observation` directe qui constate cet effet, avec sa source et sa date ;
- **Effet déduit** : une conclusion tirée d’autres observations ou faits selon une règle explicite. Elle est représentée comme une preuve dérivée rattachée à la réalisation, avec ses prémisses et sa confiance.

Une réalisation peut donc être directement observée, déduite ou encore sans preuve suffisante. L’absence d’observation ne prouve pas l’absence d’effet. Une observation brute ne devient pas automatiquement une réalisation, et une déduction ne doit pas être présentée comme une observation directe.

### 4.5 Observation

Une **Observation** enregistre une information constatée, sans affirmer nécessairement sa cause ni sa capacité à valider un objectif. Attributs : sujet (compte/personnage ou sujet non classé), type et valeur observés, date, provenance, source, fraîcheur et confiance.

Les observations identiques issues de synchronisations successives peuvent être dédupliquées. Les changements de valeur ou de provenance doivent rester distinguables. Un événement non identifié reste une observation non classée.

### 4.6 Preuve

Une **Preuve** est un élément qui étaye une assertion. Elle peut servir à évaluer une règle de validation d’objectif ou à étayer une réalisation d’effet. Elle peut être :

- automatique, par exemple issue d’une progression d’API ;
- manuelle, par exemple une déclaration du joueur ;
- dérivée, si elle résulte explicitement d’observations et d’une règle déterministe.

Attributs : mode, cible étayée (règle de validation ou réalisation d’effet), valeur ou observations support, sujet, date, provenance, confiance et résultat (`SUFFICIENT`, `INSUFFICIENT`, `INDETERMINATE`). Une preuve peut avoir zéro ou plusieurs observations support dans le cas d’une déclaration manuelle directe. Une preuve dérivée référence ses prémisses et la règle de déduction ; une preuve observée référence l’observation directe. Le lien vers une exécution est facultatif.

Les preuves admises sont les éléments de référence pour établir l’état d’un objectif. Une preuve peut valider le résultat sans identifier une exécution.

### 4.7 État d’objectif

L’**État d’objectif** est une projection calculée ou matérialisée à partir des preuves admises, pour un objectif (et éventuellement un palier) et un sujet donnés. Il peut porter la progression connue, la cible, le statut (`INCOMPLETE`, `ACHIEVED`, `UNKNOWN`), les preuves retenues et la date de calcul.

L’état d’objectif est dérivé ; les preuves restent les éléments de référence. Une matérialisation éventuelle ne doit pas rendre les preuves redondantes ni empêcher le recalcul. L’absence de preuve ne signifie pas automatiquement une progression nulle. L’évaluation vraie de l’expression d’achèvement donne `ACHIEVED`, une évaluation fausse donne `INCOMPLETE`, et une évaluation indéterminée donne `UNKNOWN`.

## 5. Connaissance, confiance, provenance et fraîcheur

Ces dimensions sont indépendantes :

| Dimension | Signification | Valeurs / données essentielles |
|---|---|---|
| État de connaissance | L’information est-elle disponible et cohérente ? | `KNOWN`, `UNKNOWN`, `CONFLICTING` |
| Confiance | Quel degré de confiance accorder à une affirmation connue ? | `VERIFIED`, `PROBABLE`, `ESTIMATED` |
| Provenance | Comment et d’où l’information provient-elle ? | API, documentation, saisie manuelle, déduction ; source et contexte |
| Fraîcheur | À quel moment l’information a-t-elle été vérifiée ou observée ? | Date/heure, éventuellement validité ou règle d’expiration |

`UNKNOWN` est un état de connaissance, pas un niveau de confiance. Il ne signifie ni faux, ni zéro, ni disponible. La confiance qualifie une affirmation connue. Une donnée ancienne peut avoir été `VERIFIED` à sa date de vérification tout en étant désormais périmée. Des observations contradictoires donnent `CONFLICTING` jusqu’à résolution et conservent leurs dates et provenances. Tant que les preuves pertinentes se contredisent, l’évaluation de l’objectif reste indéterminée ; aucune preuve n’est choisie automatiquement. L’état ne peut être recalculé qu’après une résolution explicite du conflit.

## 6. Règles métier

1. **Catalogue, état et exécution sont distincts.** Le catalogue décrit des règles et résultats attendus ; les données personnelles décrivent des faits ; l’exécution décrit ce que le joueur a fait.
2. **Action et objectif ne se confondent pas.** Une action contribue à un objectif ; seule une preuve admise par sa règle de validation établit son état.
3. **Planification et exécution sont distinctes.** Une action proposée ou planifiée n’est pas une exécution. Seule une action commencée ou réalisée possède une `ActionExecution`.
4. **Effets et connaissance sont distincts.** Effet théorique → éventuelle `ActionExecution` → assertion de `EffectRealization` → observation directe et/ou preuve dérivée. L’observation ou la déduction étaye la réalisation sans se confondre avec le fait affirmé. La preuve évalue ensuite un objectif ; les liens causaux peuvent être inconnus ou absents.
5. **Portées distinctes.** Portée d’exécution, portée d’un effet et portée de validation sont explicites ; elles peuvent différer.
6. **Répétabilité distincte de la cible.** La politique d’action décrit les répétitions autorisées ; la quantité cible appartient à l’objectif ou au palier.
7. **Reset explicite.** Toute limite par période indique la période, le fuseau/heure de référence nécessaire et la portée compte/personnage. Un cooldown ne se confond pas avec la durée d’exécution. Une limite de répétition et un cooldown peuvent se cumuler ; toutes les contraintes applicables doivent permettre l’action.
8. **Arbres logiques intègres.** Les arbres de composition d’objectifs, de conditions et de validation utilisent des groupes `ALL`/`ANY` imbriquables, une racine unique, des feuilles typées et aucun nœud partagé. La combinaison des règles de validation est toujours explicite. Les trois types d’arbres suivent la même logique à trois états : `ALL` est faux si un enfant est faux, vrai si tous sont vrais, sinon inconnu ; `ANY` est vrai si un enfant est vrai, faux si tous sont faux, sinon inconnu.
9. **Cycles interdits dans les dépendances et compositions.** Le graphe de composition des objectifs et le graphe orienté de prérequis entre actions/objectifs doivent être acycliques. Le validateur signale le chemin cyclique. Un cycle demeure invalide même s’il apparaît dans une branche `ANY`, afin que la résolution ne dépende pas d’une sélection implicite de branche. Les liens de contribution ou de preuve ne deviennent pas des dépendances par défaut.
10. **Événements identifiés.** Une `EventOccurrence` est une donnée temporelle hors catalogue et doit référencer une `EventDefinition`. Un événement non identifié reste une observation non classée. Une occurrence annulée n’est pas une disponibilité planifiable.
11. **Participation distincte de la validation.** La participation concerne une occurrence et un compte/personnage ; elle ne prouve pas seule l’achèvement d’un objectif, sauf si une règle de validation admet explicitement une preuve suffisante correspondante.
12. **Inconnu explicite.** Toute disponibilité, progression ou quantité non disponible reste `UNKNOWN` plutôt que d’être imputée à zéro ou à faux.
13. **Traçabilité.** Les données GW2 vérifiables conservent source, provenance, fraîcheur et confiance. Les identifiants, horaires, waypoints et dépendances ne sont pas inventés.
14. **Conflits de preuves.** Des preuves contradictoires ne sont pas départagées automatiquement : l’évaluation reste indéterminée jusqu’à une résolution explicite.

## 7. Relations et cardinalités

`1` signifie obligatoire ; `0..1` facultatif ; `1..*` au moins un ; `0..*` zéro ou plusieurs.

| Relation | Cardinalité et contrainte |
|---|---|
| Pack — Objectif / Action / Ressource / EventDefinition | Un pack contient `0..*` de chaque type ; chaque donnée de catalogue appartient à `1` pack. |
| Objectif — Palier | Un objectif a `0..*` paliers ; chaque palier appartient à `1` objectif. |
| Objectif — Arbre de composition | Un objectif a `0..1` racine de composition ; chaque racine appartient à `1` objectif. Sans racine, l’objectif n’a pas d’enfants requis. |
| Arbre de composition — Nœuds | La racine peut être un groupe ou une feuille objectif-enfant. Chaque groupe a `1..*` enfants ; la racine a zéro parent et chaque autre nœud exactement `1` parent. Aucun nœud n’est partagé ; l’arbre est connecté, acyclique et à racine unique. |
| Feuille de composition — Objectif enfant | Chaque feuille référence `1` objectif ; un objectif peut être référencé comme enfant par `0..*` compositions. Le graphe de composition doit être acyclique. |
| Objectif/palier — Arbre de validation directe | Une cible a `0..1` racine de validation directe ; chaque racine appartient à `1` cible. La racine peut être une règle atomique ou un groupe. Une cible à évaluer doit avoir au moins une expression d’achèvement : pour un objectif, sa composition et/ou sa validation directe ; pour un palier, sa validation directe. |
| Objectif — Règle de combinaison d’achèvement | Si un objectif possède à la fois une composition et une validation directe, il précise `ALL` ou `ANY` pour les combiner. Cette règle n’est pas requise si une seule expression existe. |
| Arbre de validation — Nœuds | Chaque groupe a `1..*` enfants ; racine sans parent, chaque autre nœud avec exactement `1` parent ; aucun partage ; arbre connecté, acyclique et à racine unique. |
| Feuille de validation — Règle | Chaque feuille référence `1` règle de validation ; une cible peut avoir `1..*` règles combinées par son arbre explicite. |
| Action — Objectif (contribution) | Une action peut contribuer à `0..*` objectifs ; un objectif peut avoir `0..*` actions contributrices. La contribution n’est pas à elle seule une validation. |
| Action — Racine de conditions | Une action a `0..1` racine ; chaque racine appartient à `1` action. Elle peut être un groupe ou une condition atomique. |
| Arbre de conditions — Nœuds | Chaque groupe a `1..*` enfants ; la racine a zéro parent et chaque autre nœud exactement `1` parent. Aucun nœud n’est partagé entre arbres. L’arbre est connecté, acyclique et à racine unique. |
| Condition atomique — Cible | Chaque condition atomique référence `1` cible compatible avec son type. |
| Action — Politique de répétition | Chaque action a `1` politique ; une politique peut être référencée par plusieurs actions si elle est réutilisable. |
| Action — Règle de cooldown | Une action a `0..*` règles ; chaque règle cible `1` action. |
| Action — Effet théorique | Une action a `0..*` effets ; chaque effet appartient à `1` action et cible une entité typée. |
| Action — Localisation | Une action a `0..1` localisation principale ; une localisation peut être référencée par `0..*` actions. |
| Action — EventDefinition | Une action est associée à `0..1` définition ; une définition peut concerner `0..*` actions. |
| EventDefinition — EventOccurrence | Une définition de catalogue peut avoir `0..*` occurrences temporelles ; chaque occurrence identifiée référence `1` définition. Les occurrences ne sont pas des enfants statiques du pack. |
| EventOccurrence — Participation | Une occurrence a `0..*` participations ; chaque participation concerne `1` occurrence et `1` compte ou personnage. |
| Compte — Personnage | Un compte a `0..*` personnages ; chaque personnage appartient à `1` compte. |
| Action — ActionPlan | Une action a `0..*` plans ; chaque plan cible `1` action et concerne `1` compte avec `0..1` personnage selon sa portée. |
| ActionPlan — EventOccurrence | Un plan est associé à `0..1` occurrence temporelle ; une occurrence peut être liée à `0..*` plans. |
| ActionPlan — ActionExecution | Un plan conduit à `0..1` exécution connue ; une exécution référence `0..1` plan d’origine. Une exécution peut exister sans plan. |
| Action — ActionExecution | Une action a `0..*` exécutions ; chaque exécution concerne `1` action et `1` compte, avec `0..1` personnage. Le personnage est obligatoire si la portée d’exécution est `PERSONNAGE`. Une exécution est commencée ou réalisée, jamais simplement planifiée. |
| ActionExecution — EffectRealization | Une exécution peut être associée à `0..*` réalisations d’effet ; une réalisation référence `0..1` exécution causale connue. |
| Effet théorique — EffectRealization | Un effet théorique peut correspondre à `0..*` réalisations ; une réalisation référence `0..1` effet théorique correspondant. |
| EffectRealization — Preuve | Une réalisation reçoit `0..*` preuves ; chaque preuve cible soit `1` réalisation, soit `1` règle de validation, jamais les deux à la fois. |
| EffectRealization — Observation | Une réalisation peut être directement étayée par `0..*` observations ; une observation peut concerner `0..*` réalisations ou aucune si le lien n’est pas établi. |
| Sujet — Observation | Chaque observation a `1` sujet compte/personnage, ou un sujet non classé explicitement lorsqu’il n’est pas identifié. Le personnage est facultatif uniquement pour une portée compte ou non classée. |
| Règle de validation — Preuve | Une règle reçoit `0..*` preuves ; chaque preuve cible soit une règle, soit une réalisation d’effet (contrainte exclusive). |
| Preuve — Observation | Une preuve s’appuie sur `0..*` observations ; zéro est permis pour une preuve manuelle directe dont la provenance est enregistrée. |
| Preuve — Exécution | Lien facultatif `0..1` vers l’exécution ; aucune exécution n’est requise pour valider un résultat. |
| Objectif — État d’objectif | Un objectif a `0..*` états selon les sujets ; chaque état vise `1` objectif/palier et `1` compte/personnage selon la portée de validation. |
| Source — Donnée/assertion | Une donnée peut avoir `0..*` références de source ; chaque référence porte son origine et ses dates pertinentes. |

Les cardinalités autorisent les données partielles. Par exemple, une action peut n’avoir ni lieu ni cooldown ; une occurrence annulée reste enregistrée ; une preuve peut ne pas être rattachée à une exécution. Les contraintes de portée interdisent toutefois un état de personnage sans personnage associé.

## 8. Diagrammes conceptuels

### 8.1 Vue des domaines et des preuves

```mermaid
flowchart LR
    subgraph Catalogue[Catalogue versionné]
        Pack[Pack]
        Goal[Objectif]
        Tier[Palier d'objectif]
        Action[Action]
        Conditions[Conditions ALL / ANY]
        GoalComposition[Composition ALL / ANY]
        ValidationTree[Arbre explicite de validation]
        CompletionEval[Évaluation de l'achèvement : expression seule ou combinaison ALL / ANY]
        Repeat[Politique de répétition]
        CooldownRule[Règle de cooldown]
        EffectTheory[Effet théorique]
        EventDef[EventDefinition]
        Location[Localisation]
        Resource[Ressource]
        ValidationRule[Règle de validation]
    end

    subgraph Temporal[Occurrences temporelles]
        EventOcc[EventOccurrence planifiée / observée / annulée]
    end

    subgraph Personal[Planification, données personnelles et exécution]
        Account[Compte GW2]
        Character[Personnage]
        ActionPlan[ActionPlan]
        Execution[ActionExecution commencée / réalisée]
        EffectReal[EffectRealization assertion d'effet produit]
        Observation[Observation directe]
        Participation[Participation personnelle]
        Evidence[Preuve observée / manuelle / dérivée]
        GoalState[État d'objectif projeté]
    end

    Pack --> Goal
    Goal --> Tier
    Pack --> Action
    Action -. contribue sans valider automatiquement .-> Goal
    Action --> Conditions
    Goal --> GoalComposition
    Goal --> ValidationTree
    Tier --> ValidationTree
    Goal -. combine les expressions si les deux existent .-> CompletionEval
    GoalComposition -. expression de composition .-> CompletionEval
    ValidationTree -. expression de validation directe .-> CompletionEval
    GoalComposition -. feuilles référencent .-> Goal
    ValidationTree -. feuilles référencent .-> ValidationRule
    Action --> Repeat
    Action --> CooldownRule
    Action --> EffectTheory
    Action --> EventDef
    EventDef --> EventOcc
    Action --> Location
    EventDef --> Location
    EffectTheory --> Resource

    Account --> Character
    Account --> ActionPlan
    Character -. portée facultative .-> ActionPlan
    Action --> ActionPlan
    ActionPlan -. peut conduire à .-> Execution
    ActionPlan -. peut cibler .-> EventOcc
    Account --> Execution
    Character -. portée selon exécution .-> Execution
    Action --> Execution
    Execution --> EffectReal
    EffectTheory -. correspondance facultative .-> EffectReal
    EffectReal -. étayé par .-> Evidence
    Observation -. peut constater directement .-> EffectReal
    Evidence -. repose sur .-> Observation
    Account --> Observation
    Character -. portée facultative .-> Observation
    EventOcc --> Participation
    Account --> Participation
    Character -. portée facultative .-> Participation
    ValidationRule --> Evidence
    Evidence --> GoalState
    Goal --> GoalState
    Account --> GoalState
    Character -. portée selon validation .-> GoalState
```

### 8.2 Conditions imbriquées et dépendances

```mermaid
flowchart TD
    subgraph GoalTree[Composition d'objectifs]
        GoalRoot[Groupe ALL]
        GoalRoot --> GoalA[Objectif A]
        GoalRoot --> GoalAny[Groupe ANY]
        GoalAny --> GoalB[Objectif B]
        GoalAny --> GoalC[Objectif C]
    end

    subgraph ConditionTree[Conditions d'action]
        Action[Action] --> ConditionRoot[Racine : groupe ou atome]
        ConditionRoot --> CondA[Condition atomique A]
        ConditionRoot --> CondAny[Groupe ANY]
        CondAny --> CondB[Condition atomique B]
        CondAny --> CondC[Condition atomique C]
    end

    subgraph ValidationTree[Validation d'objectif]
        Objective[Objectif] --> ValidationRoot[Racine : règle ou groupe]
        ValidationRoot --> ValidationAny[Groupe ANY]
        ValidationAny --> ApiRule[Règle : progression API]
        ValidationAny --> ManualRule[Règle : preuve manuelle]
    end

    CondA -. peut référencer .-> Goal[Objectif / état]
    CondB -. peut référencer .-> Resource[Ressource]
    CondC -. peut référencer .-> Unlock[Déblocage]

    Note[Chaque arbre a une racine unique. Chaque autre nœud a exactement un parent. Aucun nœud n'est partagé.]
    GoalRoot -. invariant .-> Note

    subgraph Validation[Validation du graphe de dépendances]
        D1[Action ou objectif] -->|prérequis| D2[Action ou objectif]
        D2 -->|prérequis| D3[Action ou objectif]
        D3 -. arc de retour interdit .-> D1
    end
```

### 8.3 Définition, occurrence et participation à un événement

```mermaid
flowchart LR
    subgraph Catalog[Catalogue versionné]
        Def[EventDefinition]
    end
    subgraph Time[Occurrences temporelles]
        Occ[EventOccurrence planifiée / observée / annulée]
    end
    subgraph Personal[Données personnelles]
        Part[Participation]
        Account[Compte]
        Character[Personnage facultatif selon portée]
    end

    Def -->|définit 0..* occurrences| Occ
    Occ -->|0..* participations| Part
    Part --> Account
    Part -. portée facultative .-> Character
    Unknown[Événement observé non identifié] --> Obs[Observation non classée]
    Obs -. rattachement après identification .-> Def
```

## 9. Exemples GW2 illustratifs

Ces exemples montrent comment le contrat sépare les concepts. Toute donnée de pack, notamment les identifiants API, conditions exactes, horaires et preuves disponibles, doit être vérifiée avant intégration.

### 9.1 Quartz chargé et limitation quotidienne

La conversion de Quartz en Cristal de quartz chargé illustre une action localisée et une limite quotidienne par compte. Le wiki GW2 décrit la conversion de 25 Quartz à un lieu de pouvoir et une création par jour par compte. [Place of power](https://wiki.guildwars2.com/wiki/Place_of_Power)

- **Objectif/palier** : obtenir 1 Cristal de quartz chargé ; quantité cible `1`.
- **Condition** : 25 Quartz disponibles et accès à un lieu de pouvoir.
- **Action** : effectuer la conversion avec un personnage. Portée d’exécution : personnage ; portée de répétition : compte.
- **Répétition/cooldown** : limitée à 1 réalisation par jour et par compte ; la règle exacte de reset doit être sourcée dans les données du pack.
- **Effets théoriques** : consommer 25 Quartz ; produire 1 Cristal chargé ; rendre l’action indisponible au compte jusqu’au reset.
- **Planification et exécution** : un `ActionPlan` peut être proposé ou planifié ; une `ActionExecution` n’existe que lorsque la conversion est commencée ou réalisée.
- **Réalisation d’effet** : créer une `EffectRealization` seulement lorsqu’il existe une assertion que les ressources ont été consommées/produites. La relier à l’exécution si la causalité est connue.
- **Observation ou déduction** : l’inventaire constaté est une observation directe ; une quantité estimée à partir d’autres données est une preuve dérivée, jamais une observation.
- **Preuve** : une observation de possession peut valider l’objectif de ressource ; elle n’identifie pas nécessairement l’action ayant produit l’objet. Le cooldown peut être calculé depuis une exécution connue ou rester `UNKNOWN`.

### 9.2 Tequatl et quantité cible de 10

Le succès « Above the Waves » est documenté comme demandant de sauter avec succès l’onde de choc dix fois. La catégorie Tequatl décrit également les objectifs associés au combat. [Catégorie Tequatl](https://wiki.guildwars2.com/wiki/Tequatl)

- **Objectif/palier** : atteindre 10 esquives réussies de l’onde de choc ; la cible `10` appartient au palier.
- **Condition** : pouvoir participer à l’activité pertinente. Les prérequis précis du pack doivent être vérifiés.
- **Action** : esquiver avec succès une onde de choc. Exécution par personnage ; résultat potentiellement suivi au compte.
- **Répétition** : l’action est répétable ; aucune limite périodique n’est supposée ici. La cible de 10 ne signifie pas « 10 par période ».
- **Effet théorique** : incrémenter la progression du palier lorsque le critère est rempli.
- **ActionExecution** : chaque esquive enregistrée comme tentée/réussie est une exécution ; une intention de la faire ne l’est pas.
- **EffectRealization** : assertion qu’une esquive a contribué à la progression, si cette occurrence est connue. Elle peut rester sans preuve directe.
- **Observation** : progression de succès du compte issue de l’API, ou saisie manuelle si nécessaire. Une progression API ne révèle pas forcément quelle esquive l’a produite.
- **Preuve** : la progression observée atteignant 10 peut valider le palier sans lien obligatoire avec les exécutions individuelles. Si la progression est déduite d’autres faits, la preuve est marquée comme dérivée et conserve ses prémisses.

### 9.3 Tequatl comme événement programmé

La définition d’événement de Tequatl peut référencer son lieu, sa règle d’horaire et ses sources. Les occurrences planifiées sont distinctes des occurrences constatées ou annulées. Les horaires doivent être datés et revérifiés ; la liste de l’API World Boss ne constitue pas à elle seule un calendrier complet, conformément à la spécification du projet.

- **Objectif** : vaincre Tequatl ou progresser dans un succès précis associé à l’événement ; la règle exacte dépend de l’objectif retenu.
- **Condition** : une occurrence doit être disponible, et les prérequis éventuels doivent être documentés.
- **Action** : participer au combat ou satisfaire le critère ciblé. Exécution par personnage ; validation généralement au compte si la règle du succès l’établit.
- **Effets théoriques** : progression du succès selon son critère ; récompenses éventuelles uniquement si elles sont documentées. Aucun cooldown n’est ajouté sans source.
- **EventDefinition** : définition statique du catalogue — type, règle de programmation, lieu et sources versionnées.
- **EventOccurrence** : donnée temporelle distincte du catalogue, `PLANNED`, `OBSERVED` ou `CANCELLED`, avec heures, provenance et fraîcheur propres à l’occurrence.
- **Participation** : donnée personnelle qui rattache le compte ou personnage à l’occurrence lorsque cette participation est connue.
- **Observation et preuve** : progression API ou déclaration manuelle peut prouver l’objectif sans identifier l’occurrence ou l’exécution exacte. Une observation non identifiée reste non classée jusqu’à rattachement à une définition.

## 10. Choix d’implémentation laissés ouverts

Les décisions suivantes relèvent de la conception logicielle et ne sont pas fixées par ce contrat :

- la représentation physique de l’arbre de conditions et des références typées ;
- le stockage de l’état d’objectif comme projection recalculée, matérialisée ou combinaison des deux ;
- la stratégie de déduplication et de conservation des observations ;
- la forme du registre de sources, des dates d’expiration et de la politique de fraîcheur ;
- le détail des états d’exécution et de participation nécessaires au premier périmètre ;
- la convention de fuseau et la précision temporelle pour les calendriers ;
- les mécanismes permettant de déclarer et de tracer la résolution explicite de preuves contradictoires ;
- le format de distribution des packs et la validation automatique de leur contenu.

Ces choix ne changent pas les distinctions et contraintes conceptuelles documentées ici. Ils devront être explicités lors de la conception logicielle, sans les déduire arbitrairement de ce document.

## 11. Cohérence documentaire

Ce modèle formalise la priorité de phase 1 décrite dans `AGENTS.md` et `docs/PROJECT_SPECIFICATION.md` : objectifs, actions, dépendances, alternatives, cooldowns, événements, localisations, ressources, méthodes de validation et états personnels. Il conserve la séparation moteur/contenus, les référentiels statiques versionnés et vérifiables, le traitement des données personnelles côté client et l’absence de clés API dans les données distribuées.

Les technologies mentionnées comme pistes dans la spécification ne sont pas adoptées par ce contrat. Les exemples GW2 restent illustratifs et ne remplacent pas la vérification des données avant la constitution d’un pack.
