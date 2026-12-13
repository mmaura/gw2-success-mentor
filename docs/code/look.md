# Code — apparence

Pour une retouche : cette fiche, puis **une** section de `style.css` (et le `markup` d'un composant si la structure change). Rien d'autre.

1. `tools/code-index.py show client/src/ui/style.css SECTION`
2. Modifier. Structure : `tools/code-index.py show client/src/ui/X.svelte markup`
3. `node tools/ui-test/look.mjs ZONE` : construit, puis capture la zone ; `telephone` pour 390 px. Une capture par lot.
4. En fin de lot : `tools/check.sh client index ui`.

Aucun style dans les composants : tout est dans `client/src/ui/style.css`.

## Zones de l'écran
| On voit | Composant | Section | Zone `look.mjs` |
|---|---|---|---|
| Fond, textes, titres, boutons, champs, barres | tous | `base` | `ecran` |
| Encadré, rangée, pastilles de liens | tous | `commun` | `ecran` |
| Personnage, lieu (dans la barre) | `Header` | `entete`, `menu` | `entete` |
| Barre, titre de la page ; panneau du menu, mises à jour | `Root`, `Menu` | `menu` | `barre` ; `menu` |
| Modes de jeu, récompense visée | `Modes` | `entete` | `modes` |
| Deux zones ; « Dans l'heure » ; chambre forte dans « À faire » | `Root`, `Calendar`, `VaultTodo` | `zones` | `ecran` ; `calendrier` ; `chambre` ; `farm` (liste du mode *Farm*) |
| Message, annulation | `Root` | `entete` | `ecran` |
| Saisie de la clé | `KeyForm` | `entete` | `cle` |
| À faire maintenant ; avec un événement | `Now` | `maintenant` | `maintenant` ; `evenement` |
| Ici, ailleurs | `Now`, `Choice` | `propositions` | `propositions` |
| Question | `Ask` | `question` | `question` |
| Favoris, recherche, étoile | `Favorites`, `Star` | `favoris` | `favoris` |
| Carte | `MapView` | `carte` | `carte` |
| Codex, tout | `Codex` | `codex` | `codex` |
| Codex : catégories ; filtres ; festival | `Codex`, `Festival` | `codex` | `categories` ; `filtres` ; `festival` |
| Journal | `Journal` | `journal`, `codex` | `journal` |

## Classes
- **Communes** : `.card` encadré · `.row` rangée de boutons · `.head` icône, texte, liens · `.quiet` gris · `.gold` doré · `.links` wiki et Bus · `.plain` liste à puces · `.worth` gain · `.story` chronique.
- **En-tête** : `.modes` (`.star` étoile d'*Objectif*) · `.filters-bar` filtres · `.goal` · `.notice` avertissement · `.toasts` annulation.
- **Menu** : `.bar` barre (menu, personnage, lieu) · `button.reading` état de la lecture (`.old`, `.failed`) · `h1.page` titre · `dialog.menu` · `.panel` · `.read`, `.fetch` compte et données.
- **Zones** : `main.split` · `.zones` · `.todo` · `.soon` (`.all` tout montré) · `.slots` (`li.running` en cours) · `.when` · `.others` · `.aside` colonne point de passage, étoile, liens · `button.waypoint` · `small.kind` famille · `small.vault-step` étape du coffre (`.done` vert, coché ; aussi dans « ici, ailleurs »).
- **Lieux** : `.place` (À faire maintenant), `.where` (créneaux, propositions), en doré.
- **Maintenant** : `.now` · `.clock` horloge avant la remise (aussi dans « ici, ailleurs ») · `.task` consigne · `.event` et `.chain` événement et suite · `.missing` éléments manquants · `.place` lieu · `.icon` bouton à icône · `.doubt` titre d'un doute.
- **Propositions** : `.choices` · `.clamp` coupé à deux lignes.
- **Favoris** : `.stars` liste · `.star` étoile.
- **Codex** : `.codex` deux colonnes · `.leaf` catégorie · `summary[aria-current]` groupe choisi · `.filters` · `.entries` liste, aussi au journal · `.name` titre cliquable · `.rewards` · `.more` fiche ouverte · `.element` · `.detail` condition · `.done` obtenu.
- **Journal** : `.entry`.
- **Carte** : `.map` (`.full` agrandie) · `.target` cercle (`.vague`, `.dot`) · `.pin` point de passage · `.tools` · `.legend`.
- Boutons : `.main` doré, `.link` souligné, `.icon`. `[aria-pressed="true"]` : choix actif.

## Couleurs et mesures
| Nom | Emploi | Nom | Emploi |
|---|---|---|---|
| `--back` | fond | `--quiet` | texte secondaire |
| `--card` | encadré | `--gold` | accent |
| `--line` | filets | `--doubt` | doute |
| `--text` | texte | `--done` | déjà fait (vert) |

- En dur : `#2a313d` fond et `#4a5568` bord des boutons et liens ; `#ff5a4d` cible de la carte.
- Texte 17 px ; arrondis 8 px (boutons) et 12 px (encadrés) ; intervalles .5, .6, .8 et 1 rem.
- Largeur 46 rem, « À faire » 72 rem, codex 80 rem ; bascule étroite à 52 rem.
- Boutons 2,5 rem de haut au moins.

## Pièges
- Balises stylées partout : `header`, `form`, `img`, `small`, `h2` (petites capitales dorées).
- Toute icône porte une bulle (`title`), sur elle ou un parent.
- Les boutons du menu restent dans le DOM, panneau fermé : les essais les cliquent sans l'ouvrir.
- `.map` agrandie passe au-dessus de tout (`z-index: 10`).
- La CSP interdit toute police ou image externe non déclarée (`client.md`, `vite.config.ts`).
