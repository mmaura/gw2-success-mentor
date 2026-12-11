# Code — application (`client/`)

Conception : `docs/CLIENT.md`. Svelte 5, Vite 8, TypeScript 6. Français seul pour l'instant.

**Trajet** : `api` lit le compte → `state.ts` en fait des faits → moteur → `view.ts` prépare l'affichage → `ui`.
Les `.ts` sans `.svelte` se testent dans Node ; y mettre toute la logique.

### client/vite.config.ts
Sert et copie `dist/` (données) sous `data/` ; écrit la CSP, seulement à la construction. Tout nouveau domaine contacté se déclare ici : accord du propriétaire requis.

### client/src/main.ts
Monte `Root.svelte`.

### client/src/api/gw2.ts
`issue()` : seul appel avec la clé principale (D71). `read()` : lecture complète ou erreur. `excess()` : droits en trop. `call()` : tous les appels ; erreurs sans clé ni jeton.
- L'API répond 400 « invalid key » à une clé inexistante, 401 à un jeton refusé, et n'accepte que `?access_token=` (pas d'en-tête).

### client/src/store/store.ts
`openStore()` : IndexedDB, sinon mémoire. Clés : `key`, `token`, `reading`, `saved`.

### client/src/app/content.ts
`loadContent()` télécharge et vérifie les empreintes ; `contentOf()` fusionne guides et catalogue. Type `Content`. Champ nouveau : voir `data.md`.

### client/src/app/state.ts
Gestes purs (`complete()`, `refuse()`, `choose()`, `answer()`, `toggleFavorite()`…), `factsOf()` et `contextOf()` pour le moteur. `reconcile()` : changement de compte. `readingDue()` : relecture après « C'est fait ».
- `API_DELAY` : une lecture ne dément que ce qui a plus de 10 min.

### client/src/app/app.svelte.ts
Classe `App` : seul module qui lit l'heure, le réseau et le stockage. `gesture()` applique un geste et prépare « Annuler » ; `load()` lit le compte ; `run()` gère erreurs et attente.
- Piège : ne pas attendre `navigator.storage.persist()`, Firefox interroge le joueur.
- Gros objets en `$state.raw`.

### client/src/app/view.ts
`labelOf()` : succès, tâche, éléments manquants. `eventOf()` : événement et suite. `lineagesOf()` : métas parents. `cardOf()` : progression. `whyTexts()`, `doubtTexts()` : raisons en français. `iconOf()`, `waypointsOf()`, `searchIn()`, `plain()` (sans accents).

### client/src/app/codex.ts
`entriesOf()` prépare les succès et leurs textes de recherche ; `search()` filtre et trie ; `treeOf()` : groupes et catégories ; `elementsOf()` : éléments obtenus.

### client/src/i18n/i18n.ts
`t()` : texte, avec accord par `.one` et `.other` si `n` est donné ; clé ou valeur absente = erreur. `hour()`, `day()`.

### client/src/ui/Root.svelte
Onglets, messages d'erreur, clé. `client/src/ui/style.css` : tous les styles.
### client/src/ui/Header.svelte
Personnage, lieu, relecture.
### client/src/ui/KeyForm.svelte
Saisie de la clé.
### client/src/ui/Now.svelte
« À faire maintenant », « ici », « ailleurs ».
### client/src/ui/Choice.svelte
Une ligne de proposition.
### client/src/ui/Ask.svelte
La question.
### client/src/ui/Favorites.svelte
Favoris et recherche rapide.
### client/src/ui/Codex.svelte
Codex. La fiche d'un succès s'ouvre sur place.
### client/src/ui/Icon.svelte
Image officielle ; disparaît si elle ne charge pas.
### client/src/ui/Star.svelte
Étoile d'un succès.

## Tests
`client/test/state.test.ts` (contenu, gestes, affichage, codex) et `gw2.test.ts` (API). Essai réel : `tools/check.sh ui`.
- Le propriétaire peut avoir `npm run preview` ouvert (port 4173) : ne pas l'arrêter. Une construction met à jour ce qu'il voit.
