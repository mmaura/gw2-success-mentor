# Application web — conception

Statut : `[V]` (D70–D74). Le moteur est décrit dans `ENGINE.md`.

## 1. Principe
Une page statique ouverte à côté du jeu, sur un second écran ou un téléphone. Elle lit le pack, lit le compte, appelle `recommend()` et affiche le résultat. Elle ne décide rien elle-même : tout choix vient du moteur (I5).

Elle recalcule à chaque lecture du compte, à chaque geste du joueur et chaque minute (événements).

## 2. Première version (D73)
Tous les succès du jeu, sur deux niveaux (D47) :

| | Avec guide | Sans guide |
|---|---|---|
| Lesquels | *Saisons des dragons* et Maîtrise « Hors des ombres » : 294 objectifs | Les autres, environ 7 000 |
| Progression, recherche, favoris | Oui | Oui |
| Action proposée | Précise : lieu, horaire, accès | Le texte du jeu et les éléments manquants ; lieu si le wiki le donne. Signalée « pas encore de guide » |

Français et anglais ; un compte par navigateur ; utilisable hors ligne après une première visite.
Quotidiens et hebdomadaires : proposés selon le programme du jour et le but (D81) ; mensuels et répétables : consultables seulement. Succès d'un festival : marqués ouvert ou désactivé (D83). Or des coffres liés : estimé, avec l'icône du coffre (D82).

Plus tard : historique au-delà du journal (§5), sauvegarde, notifications d'événement.

## 3. Écran Maintenant
Mise en avant, dans l'ordre : nom exact du succès et son icône ; favori servi ; ce qu'il faut faire ; événement du jeu (nom exact, horaire, suite) ; éléments manquants  ; carte (D76) ; point de passage. Puis : méta-succès dont il fait partie, pourquoi cette proposition, ce qui reste à vérifier.

Disposition, menu et « Dans l'heure » : D86. Modes (D88), sous le titre de la page, *Objectif* par défaut ; priorités du mode passées au moteur comme favoris : *Routine*, périodiques au programme lu, hors fractales et festivals désactivés ; *Fractales*, catégories publiées par le catalogue (`modes`), périodiques au programme seulement ; *Objectif*, les favoris ; *Récompenses*, but points ou or (D78), gain affiché sur chaque proposition, date des prix pour l'or ; *Farm*, liste « À farmer dans les trois heures » dans « À faire » : activités à horaire (D95), en cours d'abord, celle qui remplit le plus en passant en tête ; « Dans l'heure » n'en montre que celles qui servent un objectif ; chaque ligne *Farm* porte ses récompenses garanties (D97). La proposition dit ce qu'elle sert dans le mode puis ce qu'elle remplit en passant (D87). Festivals faits ou non : menu. Le choix est conservé. Points et or d'un succès entier, en icônes (celle du comptoir en plus pour la revente), sur toutes les vues où il figure.

Sections de « À faire » : « À faire maintenant », « À faire ici » (une ligne par succès), « À faire ailleurs », question, favoris. À droite de chaque succès, deux icônes : sa page du wiki (en français si elle existe) et la recherche du Bus Magique (D75). Aucun autre symbole sans texte, hormis l'étoile des favoris et les boutons de la carte.

| Geste | Effet |
|---|---|
| **C'est fait** | Enregistre la réalisation. L'action disparaît jusqu'à la prochaine lecture (`ENGINE.md` §8). Annulable. |
| **Pas maintenant** | Refus jusqu'à la fin de la session, ou de l'occurrence d'un événement. Annulable. |
| **Choisir une alternative** ou une action d'« Ici aussi » | Devient l'action en cours ; son lieu devient le lieu courant. |
| **Copier** | Code du point de passage, à coller dans le chat du jeu. Le plus proche de la cible, à vol d'oiseau, si sa position est connue ; sinon, tous ceux de la carte, sans préférence. |

Heures affichées dans le fuseau du joueur (D44).

## 4. Favoris (D72)
Une étoile marque un succès ou un objet légendaire, et lui seul (D74). Exemple : *Saisons des dragons* et *Collectionneur de gobeurs et d'échanges*.

Ses sous-étapes deviennent prioritaires sans être marquées. Cette priorité est recalculée à chaque fois, jamais enregistrée : retirer l'étoile la supprime, sauf pour les étapes utiles à un autre favori.

Les objets légendaires attendent l'extension du modèle (Q30–Q33).

Le moteur propose toujours parmi **tous** les succès, les favoris d'abord. Un critère s'ajoute en tête de `ENGINE.md` §5 :

| Ordre | Critère |
|---|---|
| 0 | L'action fait avancer un favori, ou un prérequis d'un favori |
| 1–5 | Critères actuels, inchangés |
| puis | À égalité : succès avec guide avant succès sans guide |

- **Prochaine action** : un favori, tant qu'il en reste un de faisable, quitte à changer de carte. Sans favori faisable, n'importe quel succès.
- **Ici aussi** : tous les succès du lieu, favoris d'abord.
- **Sinon** : un favori d'un autre lieu, puis un non-favori.
- Les favoris sont à égalité entre eux.

## 5. Autres écrans
**Codex des succès** : groupes et catégories du jeu, dans son ordre. Recherche dans les noms, textes, éléments, événements et récompenses ; filtres par état et type de récompense ; tris par ordre du jeu, nom, points, or rapporté, presque finis. Un groupe se choisit comme une catégorie et montre tous ses succès. Les listes ci-dessous s'obtiennent par ces filtres.

| Liste | Contenu |
|---|---|
| ★ Favoris | Progression et ce qui reste |
| Presque finis | Succès commencés, du moins d'étapes restantes au plus ; puis ceux qui n'ont qu'une étape |
| Sur ma carte | Ce qui se fait au lieu courant, quand le lieu est connu |
| Par récompense | Points de maîtrise, titres, objets |
| Tous | Par groupe et catégorie du jeu |

« Presque fini » compte les étapes, pas la difficulté : une seule étape peut être un raid. La liste le dit, et un succès peut y être masqué.

**Journal** : ce qui a changé sur le compte entre deux lectures (progression, éléments, maîtrises, étapes d'histoire) ; 200 lectures au plus, effaçable.

**Réglages** : clé, personnage, langue, avance des événements, accès confirmés ou déduits (corrigeables), **tout effacer**.

**Accueil**, sans clé : ce que fait l'application et quelle clé créer. Sans clé, on peut parcourir les succès.

## 6. Lecture du compte
| Donnée | Point d'API | Permission |
|---|---|---|
| Succès | `/v2/account/achievements` | `account`, `progression` |
| Maîtrises (accès `mastery`) | `/v2/account/masteries` | `account`, `progression` |
| Personnages, étapes d'histoire (D68) | `/v2/characters`, `/v2/characters/:id/quests` | `account`, `characters` |
| Identité du compte | `/v2/account` (`id`) | `account` |

- Une extension ou une étape absente de l'API reste inconnue (R15, D68).
- Quand (D89) : à l'ouverture ; toutes les 5 min, page visible ; au retour sur la page après 2 min ; 2 min après une remise (00:00 UTC, lundi 07:30 UTC) ; 10 min après « C'est fait » ; sur demande, d'un clic sur l'état de la lecture, dans la barre. L'API servant des données différées, une lecture ne dément que ce qui a plus de 10 min : valeur prudente, **à mesurer**.
- Une lecture en panne est retentée d'elle-même après 15 s, 30 s, 1 min, 2 min, puis toutes les 5 min.
- Trois blocs, chacun daté : compte (succès, maîtrises, personnages, étapes), chambre forte, programme du jour. Le bloc compte incomplet (panne, 429) est rejeté en bloc : l'ancienne lecture reste, avec sa date. La chambre forte ou le programme en échec gardent leurs données et leur date ; lus avant la dernière remise, ils ne comptent plus (inconnu). Le programme n'est relu qu'après une remise.
- État dans la barre : âge de la lecture ; « ancienne » après 15 min ou une remise non relue ; « en échec ». Une lecture qui change quelque chose le dit (succès avancés, objectifs de la chambre forte). `[À vérifier]` permissions exactes (Q12) et sens du niveau des maîtrises ; d'ici là, une maîtrise n'est reconnue que si elle est acquise dans les deux sens possibles (compté depuis 0 ou 1).
- Extensions : non lues, car le pack ne dit pas à quel nom de l'API correspond un accès ; elles passent par une question.

## 7. Clé et sécurité (D71)
Le joueur saisit sa clé **une seule fois**. Elle reste dans son navigateur jusqu'à ce qu'il choisisse « Oublier ma clé ».

1. Il crée une clé dédiée, limitée à `account`, `progression`, `characters` : lecture seule, elle ne permet ni achat ni échange.
2. L'application en tire un subtoken (30 jours), seul appel où la clé figure dans une URL.
3. Elle renouvelle le subtoken d'elle-même avant l'expiration.
4. Si l'API refuse la clé (supprimée chez ArenaNet), elle le dit et en demande une autre.

L'application demande au navigateur un stockage **persistant**. Il peut néanmoins être perdu si le joueur efface les données du site, ou sur Safari après quelques jours sans visite si la page n'est pas installée sur l'écran d'accueil.

| Protection | Mesure |
|---|---|
| Scripts | Aucun tiers. CSP : tout interdit, sauf l'application elle-même, `api.guildwars2.com` et les images de `render.guildwars2.com` (icônes) et `tiles.guildwars2.com` (carte), officielles et sans référent |
| Clé et subtoken | `no-referrer`, `no-store`, jamais journalisés ni affichés ; URL exclues du cache hors ligne |
| Clé trop large | Signalée à la saisie, avec les droits en trop |
| Affichage | Échappement par Svelte ; HTML brut (`{@html}`) interdit |
| Dépendances | Versions exactes, installées sans script (`--ignore-scripts`) |
| Pack | Empreinte du manifeste vérifiée avant usage |

## 8. Stockage local
IndexedDB, effaçable d'un geste : clé, subtoken et son expiration, favoris, dernière lecture, journal, accès déclarés, réalisations, préférences. Les refus ne durent que la session. Si le navigateur refuse le stockage, l'application le dit et fonctionne le temps de la visite.

## 9. Technique
```text
client/src/
  api/      lecture de l'API GW2 → faits du moteur
  store/    IndexedDB
  app/      état de l'application, appel de engine/
  ui/       composants Svelte
  i18n/     fr.json, en.json : interface et codes de raison (D43)
```
- **Vite** pour assembler (fichiers statiques dans `client/dist/`). Outil de développement, comme Svelte : rien n'est chargé d'ailleurs.
- `client/` utilise TypeScript 6 : l'outil de contrôle de Svelte n'accepte pas encore la version 7 du moteur.
- Tests : lecture de l'API et état de l'application par Node, sans réseau ; essais d'interface à la main dans un premier temps.

## 10. Lots
| Lot | Contenu | Vérifiable par le propriétaire |
|---|---|---|
| 1 | Catalogue : publication de tous les succès par le Data Builder ; favoris et succès sans guide dans le moteur | Le bilan en ligne de commande propose aussi les gobeurs |
| 2 | Page, clé, lecture du compte, écran Maintenant, favoris | Jouer en suivant les propositions |
| 3 | Écran Succès, Réglages, anglais | Chercher, trouver un succès presque fini, tout effacer |
| 4 | Hors ligne, mise en ligne | Adresse publique : GitHub Pages (D77), par `tools/publish.sh` |

Catalogue : environ 0,9 Mo compressé dans une langue, chargé une fois.
