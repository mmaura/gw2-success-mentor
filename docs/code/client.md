# Code — application (`client/`)

Conception : `docs/CLIENT.md`. Svelte 5, Vite 8, TypeScript 6. Français seul pour l'instant.
**Trajet** : `api` lit le compte → `state.ts` en fait des faits → moteur → `view.ts` prépare l'affichage → `ui`.
Les `.ts` sans `.svelte` se testent dans Node ; y mettre toute la logique.

### client/vite.config.ts
Sert et copie `dist/` (données) sous `data/` ; écrit la CSP, seulement à la construction. Tout nouveau domaine contacté se déclare ici : accord du propriétaire requis.
### client/src/main.ts — Monte `Root.svelte`.
### client/src/api/gw2.ts
`issue()` : seul appel avec la clé principale (D71), droits `PERMISSIONS` exigés et `OPTIONAL` (`wallet`) demandés. `read()` : trois blocs datés (D89) ; compte complet ou erreur ; `offersOf()` programme du jour, sans jeton, relu après une remise (`since`) ; `vaultOf()` chambre forte (`trackOf()`) et solde ; ces deux-là en échec gardent ceux de `previous` et leur heure (`offersAt()`, `vaultAt()`). `excess()` : droits en trop. `call()` : tous les appels ; erreurs sans clé ni jeton.
- L'API répond 400 « invalid key » à une clé inexistante, 401 à un jeton refusé, et n'accepte que `?access_token=` (pas d'en-tête).
### client/src/store/store.ts
`openStore()` : IndexedDB, sinon mémoire. Clés : `key`, `token`, `reading`, `saved`, `journal`.
### client/src/app/content.ts
`loadContent()` télécharge et vérifie les empreintes, garde `updated` du manifeste ; `contentOf()` fusionne guides, catalogue, chambre forte (`vault`) et activités (`activityPack()` : lieu, événement `PROBABLE`, action sans contribution ; titre partagé par plusieurs cartes suivi du nom de la carte, D95 ; fractale sans événement, ses actions incluses du catalogue reprises avec son lieu, D96) ; `offered` : catégories dont lire le programme. Type `Content`. Champ nouveau : voir `data.md`.
### client/src/app/state.ts
Gestes purs (`complete()`, `refuse()`, `choose()`, `answer()`, `toggleFavorite()`, `playMode()`, `toggleFestival()`…), `factsOf()` et `contextOf()` pour le moteur ; modes (D88) : `MODES`, `modeOf()`, `focusOf()` objectifs passés comme favoris (festivals fermés ou sans dates écartés, D99), `priorityOf()` leur rang ; accès déduits des maîtrises et des contenus possédés (`owned()`, D85). `reconcile()` : changement de compte. Lecture (D89) : `readingDue()` cadences (`EVERY`, `BACK`, `AFTER_RESET`, « C'est fait »), `freshnessOf()` état affiché (`OLD`), `lastReset()`. `factsOf(…, now)` ignore un programme d'avant la remise.
- `API_DELAY` : une lecture ne dément que ce qui a plus de 10 min.
### client/src/app/app.svelte.ts
Classe `App` : seul module qui lit l'heure, le réseau et le stockage. `content` : publié (`loaded`) plus la chambre forte lue. `reload()` : données publiées retéléchargées, les précédentes gardées en cas d'échec (D86). `gesture()` applique un geste et prépare « Annuler » ; `tick()` relit selon les cadences de `state.ts`, page visible, sauf clé refusée (`halted`) ; `load()` lit le compte, `tell()` montre `news` ; `freshness` : état de la lecture ; `run()` gère erreurs et attente ; `plan()` retente après une panne.
- Piège : ne pas attendre `navigator.storage.persist()`, Firefox interroge le joueur.
- Gros objets en `$state.raw`.
### client/src/app/view.ts
`labelOf()` : succès, tâche, éléments manquants. `eventOf()` : événement et suite. `lineagesOf()` : méta-succès parents. `cardOf()` : progression. `whyTexts()`, `doubtTexts()` : raisons en français ; `worthOf()` : gain selon le but (D78) ; `gainsOf()` : points, pièces et revente d'un succès entier ; `resoldBy()`, `chestBy()` : l'or d'une action vient-il de la revente, d'un coffre estimé (D82). `inStory()` : à faire dans un épisode ; `episodeOf()` : nom de l'épisode d'une action d'histoire ; `iconOf()`, `waypointsOf()`, `searchIn()`, `plain()` (sans accents).
`wikiOf()`, `busOf()` : guides. `focusText()`, `passingText()` : ce que sert la proposition dans le mode, et en passant ; `vaultLabel()` : chambre forte et période ; `vaultSteps()` : étapes du coffre servies par des actions (`eventActions()` d'un événement), `outsideVault()` : objectifs dont les gains s'affichent tels quels ; `modeIcon()` : icône d'un mode ; `familyIcon()`, `objectiveIcon()` : icônes communes (D100) ; `closingOf()`, `leftText()` : horloge ; `festivalsNow()` : festivals ouverts ; `festivalOpen()` : ouvert ou incertain, avec des dates. `waypointsOf()` d'une action, `waypointsAt()` d'un lieu : `sorted` faux = position inconnue, aucun point mis en avant. `changeLine()` : ligne du journal. `festivalOf()` : festival d'un succès (D83).
### client/src/app/journal.ts
`changesOf()` compare deux lectures ; `record()` ajoute une entrée (200 au plus), oublie tout si le compte change ; `newsOf()` : nombre de changements et d'objectifs de la chambre forte avancés (D89).
### client/src/app/vault.ts
Chambre forte du sorcier (D84). `withVault()` : quotidiens et hebdomadaires attribués ajoutés au pack, valeur `acclaim` ; réclamé : plus servi ; quantité d'un événement plafonnée par `Activity.events` (D101) ; `fillers()` : actions des guides et activités qui remplissent un objectif en passant (type, traits, carte ; pas un autre world boss, D100) ; `wholeOf()` : activités d'une clause entière, qui le remplissent d'un coup (D99) ; `vaultFacts()` : avancement et programme, sauf période commencée après la lecture ; `vaultView()` : onglet ; `routineLeft()` : routine pas finie (D88). Spéciaux : affichés seulement.
### client/src/app/calendar.ts
« Dans l'heure » (D86). `slotsAt()` : événements à horaire (`cycle`) en cours ou ouvrant avant `HORIZON`, avec carte, point de passage le plus proche et succès servis ; une activité seulement si elle sert un objectif. `farmSlots()` : mode *Farm*, dans l'ordre du moteur (`engine.md`), sur `FARM_HORIZON`. `timersAt()` : page « Horaires » (D98), toutes les activités à horaire par type (`TIMER_KINDS`). `rewards` d'un créneau : récompenses garanties (D97), nom de l'API sinon du wiki.
### client/src/app/map.ts
`frame()` : cadrage d'office ; `tilesOf()` : tuiles visibles ; `zoom()`, `pan()`.
### client/src/app/codex.ts
`entriesOf()` prépare les succès et leurs textes de recherche, ceux sans catégorie en dernier (`NONE`) ; `search()` filtre (groupe ou catégorie, état…) et trie ; `treeOf()` : groupes et catégories ; `elementsOf()` : éléments obtenus.
### client/src/i18n/i18n.ts
`t()` : texte, avec accord par `.one` et `.other` si `n` est donné ; clé ou valeur absente = erreur. `hour()`, `day()`.
### client/src/ui/Root.svelte
Page courante, messages d'erreur, clé ; barre (menu, personnage, lieu, lecture) puis titre de la page ; zones « À faire » (liste *Farm* en mode *Farm*) et « Dans l'heure » (D86) ; nouveautés d'une lecture en bas.
### client/src/ui/Menu.svelte
Bouton et panneau du menu (`dialog`) : pages (`Page`), festivals, relecture du compte et des données publiées, clé.
### client/src/ui/Calendar.svelte — « Dans l'heure », deux lignes au téléphone, filtres appliqués (en cours cachés sauf `Saved.running`) ; `farm` : liste du mode *Farm*, tout montrée. Apparence de tous les écrans : `look.md`.
### client/src/ui/Slot.svelte — Un créneau : famille en sous-titre, icône, gains hors coffre, étapes du coffre (`VaultSteps`), chronique ; colonne `.aside` : point de passage (nom en bulle, copie), étoile, liens ; en cours marqué à part ; `rewards` : ligne « Garanti », `quantity()` quantité libre du wiki.
### client/src/ui/Timers.svelte — Page « Horaires » (D98) : un bloc par type d'activité.
### client/src/ui/Header.svelte — Personnage, lieu.
### client/src/ui/ReadState.svelte — Dans la barre : âge, « à relire », échec de la lecture ; un clic relit (D89).
### client/src/ui/KeyForm.svelte — Saisie de la clé.
### client/src/ui/Now.svelte — « À faire maintenant » (points de passage sur la carte seulement), « ici », « ailleurs » ; prochain retour qui compte ses occasions avant la remise, même sous une proposition (D99).
### client/src/ui/Modes.svelte — Modes (D88) avec icône, sous le titre de « À faire » ; filtres (familles, « en cours ») ; routine pas finie ; en *Récompenses*, points ou or (D78). L'avis « aucune action » reste dans `Root`.
### client/src/app/filters.ts — `familyOf()` : famille d'une action ou d'un créneau (`FAMILIES`) ; `hiddenRefusals()` : familles décochées (`Saved.hidden`) passées au moteur comme refus sans fin. `Saved.running` : « en cours » montrés dans « Dans l'heure ».
### client/src/ui/Festivals.svelte — Dans le menu : festivals ouverts, faits ou non (D88).
### client/src/ui/Choice.svelte — Une ligne de proposition ; étapes du coffre (`VaultSteps`), gains hors coffre ; nom de l'épisode pour une étape d'histoire.
### client/src/ui/Ask.svelte — La question.
### client/src/ui/Favorites.svelte — Favoris et recherche rapide.
### client/src/ui/Codex.svelte
Codex. La fiche d'un succès s'ouvre sur place.
### client/src/ui/Journal.svelte
Journal des changements.
### client/src/ui/VaultTodo.svelte — Objectifs de la chambre forte à faire ou à réclamer, dans « À faire » ; « Tout voir » ouvre la page.
### client/src/ui/VaultSteps.svelte — Une ligne par objectif du coffre servi : avancement (« au mieux » pour un méta-événement) et Acclamations « à la fin » ; terminé non réclamé en vert, coché.
### client/src/ui/Acclaim.svelte — Montant d'Acclamations astrales et son icône.
### client/src/ui/Vault.svelte
Onglet « Chambre forte » : objectifs, séries, solde, récompenses.
### client/src/ui/Links.svelte — Icônes vers le wiki et Le Bus Magique.
### client/src/ui/MapView.svelte
Carte : déplacement, zoom, agrandissement.
### client/src/ui/Icon.svelte — Image officielle ; disparaît si elle ne charge pas. `label` : bulle au survol, à donner partout où aucun parent n'en porte (contrôlé par `tools/check.sh ui`).
### client/src/ui/Story.svelte — Icône de chronique d'un succès à faire dans un épisode.
### client/src/ui/Worth.svelte — Gain de l'action selon le but.
### client/src/ui/Gains.svelte
Points et or d'un ou plusieurs succès, sur toutes les vues.
### client/src/ui/Gain.svelte
Un chiffre et son icône officielle, plus celle du comptoir ou du coffre estimé ; le texte en bulle.
### client/src/ui/Festival.svelte — Festival d'un succès : ouvert, désactivé ou incertain.
### client/src/ui/Star.svelte — Étoile d'un succès.
### client/src/ui/Clock.svelte — Horloge devant un objectif périodique à moins de `CLOSING_SHARE` (15 %) de sa période ; temps restant en bulle. En *Routine*, dans `Now` et `Choice` ; toujours dans `VaultTodo`.
## Tests
`client/test/state.test.ts` (contenu, gestes, affichage, codex), `journal.test.ts`, `gw2.test.ts` (API), `periodic.test.ts` (programme, coffres), `vault.test.ts`, `calendar.test.ts` (activités, *Farm*), `reading.test.ts` (blocs, cadences, état). Essai réel : `tools/check.sh ui`.
- Le propriétaire peut avoir `npm run preview` ouvert (port 4173) : ne pas l'arrêter. Une construction met à jour ce qu'il voit.
