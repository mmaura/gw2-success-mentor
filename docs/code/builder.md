# Code — générateur de données (`builder/`)

Emploi : `builder/README.md`. Sources : `docs/exploration/sources.md`. Python ≥ 3.11, bibliothèque standard.

**Trajet** : `sources.py` (cache) → `wrappers/` (une source chacun) → `base.py` (tous les succès) et `generate.py` (guide) → `compile.py` → `dist/`.

### builder/progression_builder/sources.py
Seul accès à l'extérieur : cache `samples/builder/`, pauses, plafond (D58). `api()` (`daily` : relu chaque jour), `api_ids()` (par 200), `wiki()` (pages). Un fichier de cache par adresse : changer une liste d'identifiants retélécharge.

### builder/progression_builder/compile.py
`main()` écrit packs, catalogue et manifeste ; une erreur = rien d'écrit. `updated()` : date du manifeste précédent si rien n'a changé. `compile_pack()` : un guide, avec noms d'événements. `assemble()` : cartes, points de passage, textes. `write_rewards()` : relecture des récompenses garanties (`build/activities/REWARDS.md`, D97).

### builder/progression_builder/catalogue.py
Tous les succès (D80), sans guide. `assemble()` : succès, périodes (D81) et actions, pur et testé. `build()` : ordre, icônes, catégories. `rewards()` : noms des récompenses. `market()`, `coins()` : or (D78) ; `estimates()` : coffres liés (D82). `festivals()` : dates des éditions (D83). `modes_of()` : catégories de chaque mode (D88), `config/catalogue.json` `modes`. `wiki_links()` : page du wiki par succès. `config/catalogue.json` : écartés d'office, icônes absentes de l'API (référence : page `File:` du wiki officiel, ex. `File:AP.png`), icônes de famille prises aux catégories de succès (`categoryIcons`, D100).

### builder/progression_builder/vault.py
Chambre forte du sorcier (D84), API publique : `assemble()` (pur, testé) et `build()` ; devise : `config/vault.json` ; remises reprises du catalogue (D81). Lot C : `matches()` titre anglais → clauses par les règles de `config/vault-matches.json` ; `places_of()` cartes et régions de l'API ; `types_of()` traits par type d'action d'un guide (`actionTypes`) ; `aliases_of()` alias vérifiés sur leur page du wiki ; sans correspondance : `build/vault/MATCHES.md` (`compile.write_matches()`). Lot E : `with_activities()` relie une clause `kinds` à ses activités.
### builder/progression_builder/activities.py
Activités du lot E (D92, D95, D96) : méta-événements, world boss, convergences et fractales ; les trois premiers depuis la minuterie d'événements du wiki (`Widget:Event_timer/data.json`). `assemble()` (pur, testé) : une activité par titre et carte, `cycle`, type et traits, point de passage du code de chat (`waypoint_id()`) placé par les points d'intérêt de l'API ; `targets()` : activités dont le nom finit par la cible d'une clause ; `build()`. Fractales (D96) : `fractal_scales()` lit `Template:Fractal info`, `fractal_activities()` une activité par fractale, sans horaire, sur la carte d'entrée, avec les actions du catalogue des quotidiennes qui la désignent (nom ou échelle) ; `french_title()` nom par les liens entre langues ; activités à horaire (D98) : `timed_pages()` pages essayées, `timed_french()` premier nom trouvé. Récompenses (D97) : `guaranteed()` lignes garanties sans condition, limite par compte (`rewardLimits`) ; `build()` les nomme par l'API si la page de l'objet a un seul identifiant connu. Événements par activité (D101) : `meta_members()` lit la propriété « Is part of meta event », `event_counts()` (pur, testé) compte, sous-méta-événements compris. Types, traits, entrées écartées, règles des fractales : `config/activities.json`.
### builder/progression_builder/events.py
`texts()` : nom officiel, événements précédents, méta-événement, par langue. Page du wiki de chaque événement : `config/events.json` (obligatoire). Nom : API v1 par identifiant, sinon lien français du wiki, sinon anglais signalé.

### builder/progression_builder/generate.py
Guide « Return » depuis l'API et le wiki. Le plus gros fichier : ne lire que la méthode utile. `run()` : déroulé ; `_action()` : une action ; `_event()` : événement et horaire ; `_access()`, `_unlocks()` : accès ; `_episode()` : épisode, offert selon `seasonAccess` de la config (D85) ; `_place()` : lieu (coordonnées du wiki, sinon centre du secteur) ; `classify()` : modèle d'action d'après le texte.
- Le titre d'événement qu'il écrit est remplacé à la compilation par `events.py`.

### builder/progression_builder/__main__.py
Commande du guide ; `merge()` et `load_manual()` réunissent le manuel (`objectives/`) et le généré (`generated/`).

### builder/progression_builder/check.py
`check()` : contrôles bloquants d'un pack, textes compris. Un texte non attendu est une erreur.

### builder/progression_builder/base.py
`build()` : tous les succès, API et wiki ; écrit `build/base/`. `wiki_record()`, `wiki_tiers()` : succès du seul wiki (D80) ; sans catégorie de l'API, celle qui porte le nom de sa page du wiki. `match_rows()` rapproche éléments et lignes du wiki.

### builder/progression_builder/objects.py
Objets légendaires (Q30–Q33), pas encore employé par l'application.

### builder/progression_builder/wikitext.py
Lecture du wikitexte : `infobox()`, `plain_link()`, `templates()`, `section()`.

## Wrappers
### builder/progression_builder/wrappers/achievements.py
API : succès, catégories, groupes. `listing()` : ordre du jeu.
### builder/progression_builder/wrappers/maps.py
API : cartes et points de passage.
### builder/progression_builder/wrappers/names.py
API : noms d'objets, apparences, miniatures.
### builder/progression_builder/wrappers/places.py
API : lieux retrouvés par leur nom anglais.
### builder/progression_builder/wrappers/recipes.py
API : recettes.
### builder/progression_builder/wrappers/stories.py
API : histoires et étapes.
### builder/progression_builder/wrappers/fractals.py
Wiki : échelles des fractales ; `french_links()` liens du wiki français vers l'anglais (`WIKI_FR` de `sources.py`) ; `french_backlinks()` page française qui désigne une page anglaise, si elle est seule (D98).
### builder/progression_builder/wrappers/timers.py
Wiki : horaires d'événements.
### builder/progression_builder/wrappers/wiki_achievements.py
Wiki : lignes de succès, composition des méta-succès.
### builder/progression_builder/wrappers/wiki_contents.py
Wiki : contenu moyen des conteneurs (`parse()`, règles en tête du fichier), identifiants d'objet par page. Requêtes sémantiques par 15.
### builder/progression_builder/wrappers/wiki_pages.py
Wiki : fiches d'événement, de lieu, d'objet (`box()`, `card()`).
### builder/progression_builder/wrappers/wiki_recipes.py
Wiki : forge mystique.
### builder/progression_builder/wrappers/wiki_rewards.py
Wiki : ce qui donne un objet ; `given_by()` ce que donne une page (D97).
### builder/progression_builder/wrappers/wiki_stories.py
Wiki : enchaînement des étapes d'histoire.
### builder/progression_builder/wrappers/wiki_tables.py
Wiki : tableaux d'éléments.
### builder/progression_builder/wrappers/wiki_vendors.py
Wiki : vendeurs.
