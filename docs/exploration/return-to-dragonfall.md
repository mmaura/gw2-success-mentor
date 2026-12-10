# Cas d'étude : *Return to Dragonfall* (D19)

Confronte le modèle conceptuel (`model/`) à un cas réel. Collecte du 2026-12-09, build API 211479, outils `tools/explore/`.
Les données citées sont des constats d'exploration, pas des données de pack validées (I4).

Abréviations de source : **API** (`/v2/…`), **CPT** (API du compte), **WIKI** (wiki.guildwars2.com, GFDL).

## 1. Données constatées

### Objectifs
| ID API | Nom | Paliers (API) | Nature | Source de la composition |
|---|---|---|---|---|
| 5790 | Seasons of the Dragons | 4 / 10 / 16 / 24 | méta de méta | WIKI (24 objectifs listés) |
| 5995 | Return to Dragonfall | 2 / 4 / 6 / 8 | méta | WIKI (8 objectifs listés) |
| 5877 | Return to The End | 1 | étape d'histoire | — |
| 5922 | Return to Descent | 1 | étape d'histoire | — |
| 5921 | Crop Harvester: Dragonfall | 15 | récolte (plantes) | — |
| 5902 | Woodland Management: Dragonfall | 30 | récolte (bois) | — |
| 5863 | Ore Miner: Dragonfall | 30 | récolte (minerai) | — |
| 5939 | Local Response: Dragonfall | 30 | événements quelconques | — |
| 5997 | Revenge of the Champions: Dragonfall | 3 | champions quelconques | — |
| 6003 | Revenge of Kralkatorrik | 1 | réussite d'un méta-événement | — |

- API : aucune définition ne porte de `bits` ni de lien vers ses enfants ; seul le compteur de paliers existe. Les enfants se retrouvent par la catégorie, et les `bits` du compte : `seasons-of-the-dragons.md` §2.
- API : les prérequis entre succès existent (`End Conjecture` 5960 → `Parallel Analysis` 5990).
- WIKI : la composition de 5790 cite `Return to Siren's Landing` sous l'ID 9991, inexistant dans l'API (ID réel : 5748).
- WIKI : 5790 se décrit « 24 Return meta-achievements », mais sa liste compte 23 « Return » et `End Conjecture` ; d'autres « Return » (saisons 1–4, extensions) n'y figurent pas.

### Accès, histoire, carte, événements
- WIKI : catégorie et étapes d'histoire exigent `pof` et `lws4`. CPT : `access` liste les extensions, pas les épisodes de Living World.
- API : épisode `6. War Eternal` (story 90, drapeau `RequiresUnlock`) ; 5 étapes (quests 547–552) sans ordre exposé. WIKI : *The End* est la 1ʳᵉ étape, *Descent* la 5ᵉ.
- CPT : `/v2/characters/:id/quests` donne les étapes d'histoire **par personnage** (sens exact : `seasons-of-the-dragons.md` §1) ; `/v2/account/achievements` donne les succès **par compte**.
- API : carte 1317 (publique) et 1318 (instance), même nom ; 4 waypoints avec code de chat et coordonnées continentales. Carte absente de l'étage par défaut, présente à l'étage 49.
- WIKI : nœuds de récolte par type (2 minerais, 4 bois, 8 plantes), sans position.
- WIKI : méta-événements enchaînés *The Battle of Dragonfall* → *Break the Crystal Dragon* → *Engage Kralkatorrik*, déclenchés par la progression collective de la carte (3 camps au palier 4), sans horaire. Identifiants d'événement (GUID) et coordonnées présents sur le wiki.
- CPT : aucun des 10 objectifs n'est commencé ; aucune des étapes 547/549 n'est accomplie sur les 5 personnages.

## 2. Description dans le modèle actuel

| Élément réel | Entités | Difficulté |
|---|---|---|
| 5995, 5790 | `Objective` + composition + `ObjectiveTier` ; validation directe par compteur CPT | Les paliers comptent des **enfants achevés** : ils dépendent de la composition (résolu : D27). |
| 5921 / 5902 / 5863 | `Action` « récolter un nœud de type X dans la carte 1317 », `TheoreticalEffect` `OBJECTIVE_PROGRESS` +1 | L'action porte sur **n'importe quel nœud d'une catégorie dans une zone** : pas de `Location` ponctuelle. Résolu : D30. Respawn des nœuds : non sourcé → `UNKNOWN`. |
| 5939, 5997 | `Action` « réussir un événement / tuer un champion dans la zone » | Action générique ; une même exécution (*Engage Kralkatorrik*) contribue à 5939, 5997 et 6003. Le modèle le permet (contribution `0..*`). |
| 6003 | `EventDefinition` *Engage Kralkatorrik*, `Action` liée, validation par compteur CPT | Ni `SCHEDULED` ni `PLAYER_TRIGGERED` au sens d'un joueur : déclenchement par **état collectif de la carte**, non observable par l'API. Occurrence seulement manuelle. |
| 5877 / 5922 | `Action` portée `CHARACTER` (étape d'histoire), objectif portée `ACCOUNT` | Confirme R06. Ordre des étapes : WIKI seulement. Accès `lws4` : `Unlock` non vérifiable par l'API. |
| Waypoints | `Location` | Couverts par l'API (code de chat, coordonnées). |

Aucun cooldown ni limite périodique dans ce cas : R08, R09, `RepeatPolicy LIMITED` et `CooldownRule` ne sont pas éprouvés.
Aucune `EffectRealization` n'a été nécessaire : toutes les validations passent par des compteurs CPT (R03).

## 3. Confrontation aux règles

| Règle | Constat |
|---|---|
| R03 `[V]` | Confirmée : les compteurs CPT valident sans identifier l'action. |
| R05 | Non sollicitée dans ce cas : la chaîne effet → réalisation → preuve n'apporte rien ici. |
| R06 `[V]` | Confirmée : histoire par personnage, succès par compte. |
| R07 | Toute définition API porte des paliers avec `count` : la quantité peut vivre dans `ObjectiveTier` seul. |
| R10 `[V]` | **Mise en défaut** : un palier de méta compte les enfants achevés, il n'a pas de validation directe propre. Composition (WIKI) et compteur (CPT) mesurent le même fait : ni `ALL` ni `ANY` ne décrit cette redondance. Résolu : D27, D28. |
| R12 `[V]` | Applicable : prérequis API entre succès ; ordre des étapes d'histoire (WIKI). |
| R15 `[V]`, R19 | Absence d'un succès dans CPT = « non commencé », donc connu. Compatible si la `ValidationRule` déclare le traitement des données absentes (attribut existant). |
| R17 | Confirmée et à durcir : l'erreur d'ID 9991 impose un recoupement API ↔ WIKI. |
| R18 | Confirmée : une étape d'histoire exige un personnage. |
| `Action` | Aucune source ne décrit d'action structurée : elles sont rédigées à la main à partir du texte des succès et du wiki. |
| `EventDefinition` | Les quatre types existants ne mentionnent pas le déclenchement par état collectif d'une carte. Résolu : D31. |

Cooldowns et horaires : `seasons-of-the-dragons.md`.
