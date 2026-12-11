# Décisions et questions ouvertes

Source unique des décisions `[V]` et des questions `[O]`. Une décision révisée est remplacée par une nouvelle entrée qui cite l'ancienne.

## Décisions

| ID | Date | Décision | Réf. |
|---|---|---|---|
| D01 | 2026-12-03 | Traitement côté client ; serveur statique uniquement ; aucun backend de comptes ou progressions, aucune base utilisateur distante. Remplacée par D22. | I1 |
| D02 | 2026-12-03 | Clé API GW2 jamais transmise au serveur ni versionnée ; données personnelles locales et supprimables. | I2 |
| D03 | 2026-12-03 | Moteur générique ; contenus GW2 en packs indépendants, versionnés, validables. | I3 |
| D04 | 2026-12-03 | Moteur déterministe et explicable. | I5 |
| D05 | 2026-12-03 | Priorité à la phase 1 (modèle) ; ni interface, ni moteur ou Data Builder complet. | ROADMAP |
| D06 | 2026-12-04 | Achèvement par composition et/ou validation directe ; `CompletionRule` obligatoire si les deux existent. Remplace l'obligation d'une validation directe pour toute cible. | R10 |
| D07 | 2026-12-04 | Logique à trois états commune aux trois types d'arbres. | R11 |
| D08 | 2026-12-04 | Absence d'information = `UNKNOWN` ; preuves contradictoires non départagées automatiquement. | R15, R16 |
| D09 | 2026-12-04 | Une preuve API admise peut valider un objectif sans identifier l'action. | R03 |
| D10 | 2026-12-04 | Portées d'exécution, d'effet et de validation distinctes ; limites de répétition et cooldowns cumulables. | R06, R09 |
| D11 | 2026-12-04 | Événements, occurrences, participations et validations distincts ; cycles invalides même dans une branche `ANY`. | R12–R14 |
| D12 | 2026-12-09 | Documentation organisée en index : un fait = un endroit, statut par tag, budgets de taille. | AGENTS |
| D13 | 2026-12-09 | `WORKFLOW.md` supprimé. | — |
| D14 | 2026-12-09 | Découpage en 5 phases issu de la spécification ; le découpage en 3 phases de l'ancienne architecture est abandonné. | ROADMAP |
| D15 | 2026-12-09 | Services distants (comptes, synchronisation, contributions communautaires, apprentissage statistique) hors périmètre. Toute réintroduction exige une nouvelle décision. | ARCHITECTURE |
| D16 | 2026-12-09 | Identifiants du modèle (entités, énumérations) en anglais ; prose en français. | model/INDEX |
| D17 | 2026-12-09 | Création de ce journal. Les « 39 décisions » citées par l'ancienne architecture ne sont pas traçables ; leur contenu est repris en `[P]`. | ARCHITECTURE |
| D18 | 2026-12-09 | Aucun commit, push ni opération Git destructive sans autorisation explicite du propriétaire. | AGENTS |
| D19 | 2026-12-09 | Exploration des données réelles (API GW2 publique et du compte, wiki) avant la validation des règles (Q01), dans le respect des conditions d'utilisation des sources. Outils versionnés dans `tools/explore/`, identifiés comme exploratoires ; échantillons ignorés par Git ; clé API hors dépôt. | ROADMAP |
| D20 | 2026-12-09 | Les questions ouvertes portent une nature : **F** fait, tranché par l'exploration (D19) ; **M** modélisation, l'exploration étaye une proposition soumise au propriétaire ; **A** arbitrage du propriétaire. Une exploration cible une question et s'arrête quand elle est tranchée ou devenue un arbitrage. | D19 |
| D21 | 2026-12-09 | La quantité possédée d'un objet est la somme de tous ses emplacements (banque, stockage de matériaux, sacs partagés, sacs et équipement de chaque personnage, armurerie légendaire) ; l'absence dans une partie des emplacements ne prouve rien. | R15, `exploration/conflux.md` |
| D22 | 2026-12-09 | Remplace D01. Exécution côté client au maximum. Le serveur publie des fichiers statiques, compilés par des traitements planifiés à jours et heures fixes à partir de sources publiques. Un traitement à la demande n'existe que par décision explicite, au cas par cas. Aucune donnée personnelle côté serveur, aucun backend de comptes, aucune base utilisateur distante. | I1, ARCHITECTURE |
| D23 | 2026-12-09 | Complète D02 : le serveur ne relaie aucune requête authentifiée (pas de proxy de l'API GW2 pour contourner CORS). | I2, D25 |
| D24 | 2026-12-09 | Publication planifiée : les référentiels publics volatils (rotation des quotidiens, noms d'objets, build) sont republiés automatiquement s'ils passent les validateurs, sinon la version précédente est conservée. Le contenu des packs (actions, dépendances, horaires) n'est publié qu'après validation du propriétaire. | I3, I4, ARCHITECTURE |
| D25 | 2026-12-09 | Tranche Q13. Requêtes authentifiées depuis le navigateur par `?access_token=` (l'API refuse le préflight de l'en-tête `Authorization`), à trois conditions : (1) seul un subtoken circule dans les URL, jamais la clé principale ; (2) aucune URL de l'API complète n'est journalisée, rapports d'erreur compris ; (3) les réponses authentifiées ne sont pas mises en cache sous leur URL (cache HTTP du navigateur, cache de l'application). | I2, `exploration/api-access.md` |
| D26 | 2026-12-09 | Tranche Q14. La clé principale est conservée localement dans le navigateur, jamais sur le serveur (I2), et sert à émettre les subtokens. Subtoken : droits minimaux, limités aux fonctions actives (Q12), sans restriction `urls` ; durée choisie par le joueur, 30 jours par défaut. Risque accepté : une compromission du site ou du poste expose la clé principale. | I2, D25, `exploration/api-access.md` |
| D27 | 2026-12-10 | Tranche Q17, complète D07, révise D06 : opérateur `AT_LEAST(N)` (« au moins N enfants ») dans les arbres logiques ; un palier peut avoir une composition. | R10, R11, `model/logic.md` |
| D28 | 2026-12-10 | Tranche Q18, complète D06 : `CompletionRule` = `EQUIVALENT` quand composition et validation directe mesurent le même fait ; leur divergence donne `CONFLICTING`. | R10, R16, `model/logic.md` |
| D29 | 2026-12-10 | Tranche Q34 : les objets légendaires sont reportés après le premier pack (phase 2) ; Q30–Q33 sont reportées avec eux. | ROADMAP |
| D30 | 2026-12-10 | Tranche Q19 : pas d'entité nouvelle pour les actions génériques ; `Location` désigne un point ou une zone. Un événement précis qui fait avancer un objectif générique le déclare dans le pack. | I5, `model/catalogue.md` |
| D31 | 2026-12-10 | Tranche Q20 : pas de type nouveau ; `VARIABLE` couvre tout déclenchement dépendant d'un état du jeu non observable par l'API, dont les seuils collectifs. | R15, `model/catalogue.md` |
| D32 | 2026-12-10 | Tranche Q23 : horaires d'événements en règle cyclique ancrée sur 00:00 UTC (`RECURRING`), issus du wiki. Confiance `PROBABLE`, `VERIFIED` après constat en jeu. Seuls les horaires utiles au pack sont repris, avec source et date ; sans horaire sourcé, `UNKNOWN`. | I4, D24, `model/catalogue.md` |
| D33 | 2026-12-10 | Tranche Q21 : l'accès à un épisode du Monde vivant est un `Unlock` déclaré par le joueur. Un succès d'histoire accompli dans l'épisode pré-remplit la réponse (`PROBABLE`) ; sinon `UNKNOWN`, et le moteur invite à vérifier. | R15, `model/catalogue.md` |
| D34 | 2026-12-10 | Tranche Q22 : `CooldownRule` reste rattachée à `Action` seule. Une récompense périodique déjà obtenue ne rend pas l'action indisponible. | R09 |
| D35 | 2026-12-10 | Tranche Q24 : tout succès d'un pack est identifié par son ID, qui doit exister dans l'API. Un écart de nom ou de composition entre API et wiki bloque la publication jusqu'à décision du propriétaire. | I4, R17, D24 |
| D36 | 2026-12-10 | Objectifs périodiques (Q25–Q29) reportés après le premier pack. Limite temporaire à I3 acceptée : ajouter un festival ou des quotidiens pourra exiger d'étendre le modèle et le moteur. | I3, ROADMAP |
| D37 | 2026-12-10 | Revue des règles : R02, R04, R08, R17–R20 validées (R17 complétée par D35, R04 absorbe R01, supprimée) ; R05 simplifiée, R07 réécrite. | `model/rules.md` |
| D38 | 2026-12-10 | Tranche Q02 : un `ActionPlan` désigne un personnage si la portée d'exécution est `CHARACTER`. | R18, `model/cardinalities.md` |
| D39 | 2026-12-10 | Complète D06 : un objectif à paliers est atteint quand son palier le plus élevé l'est, et ne porte aucune expression d'achèvement propre. | R10 |
| D40 | 2026-12-10 | Tranche Q01 : modèle conceptuel validé dans son ensemble, hors contenus reportés (D29, D36). Validé sur documents seulement : le premier pack pourra imposer des ajustements. | `model/` |
| D41 | 2026-12-10 | Tranche Q03 et Q10. Packs écrits en JSON, un fichier par méta dans `packs/gw2/<pack>/` ; références par identifiant lisible typé ; arbres imbriqués ; paliers de méta déduits de la liste des membres. Distribution : un fichier compilé par pack et un `manifest.json` (version, empreinte). Contrôles automatiques bloquants. | `ARCHITECTURE.md`, exemple `tools/explore/pack-essai/` |
| D42 | 2026-12-10 | Une action sans limite de répétition sourcée est notée `UNLIMITED` avec la confiance `PROBABLE`. | R09, `model/catalogue.md` |
| D43 | 2026-12-10 | Application multilingue ; français (défaut) et anglais au départ. Complète D41 : un seul pack par contenu, qui déclare ses langues et sa langue par défaut ; ses textes vivent dans un fichier par langue, jamais dans les données. Noms du jeu tirés de l'API à la compilation quand elle les fournit. Une langue déclarée incomplète bloque la publication ; une langue absente est remplacée par celle par défaut, avec signalement. Le moteur produit des codes de raison, traduits à l'affichage. | I4, I5, `ARCHITECTURE.md` |
| D44 | 2026-12-10 | Tranche Q08 : heures enregistrées en UTC, à la minute, affichées dans le fuseau du joueur. | R08, D32 |
| D45 | 2026-12-10 | Tranche Q06 pour les packs : chaque pack contient son registre de sources (type, adresse, date de vérification), sans expiration. Si la version du jeu a changé depuis la vérification, le pack est signalé « à revérifier », sans blocage. | R17 |
| D46 | 2026-12-10 | Phase 1 close. Q04, Q05, Q07, Q09 et le reste de Q06 sont reportées en phase 4. | ROADMAP |
| D47 | 2026-12-10 | Objectif du produit : couvrir et rendre cherchables tous les succès, événements et objets légendaires, sur deux niveaux. **Catalogue complet** produit automatiquement et contrôlé, sans validation unitaire ; **guides détaillés** rédigés progressivement, validés par le propriétaire (D24). Un contenu sans guide est affiché « pas encore de guide ». Packs par thème chargés à la demande, une seule recherche pour le joueur. D29 et D36 restent des reports : les objets légendaires et les objectifs périodiques devront être traités. | I3, I4, ROADMAP |
| D48 | 2026-12-10 | Sources des guides : API et wiki (faits seulement, rédigés et sourcés). Le Bus Magique : aucune extraction ni adaptation sans accord écrit de l'éditeur ; liens, sans usage commercial : D75. | I4, https://www.lebusmagique.fr/about/legal/ (art. 3), https://www.lebusmagique.fr/about/cgu/ (art. 9 et 11) |
| D49 | 2026-12-10 | La Maîtrise « Hors des ombres » (3050) entre dans le pack *Saisons des dragons* comme objectif facultatif. | D47, VISION |
| D50 | 2026-12-10 | Tranche Q36 : une contribution peut viser un élément précis d'un succès dont l'API décrit les éléments (`bits` de la définition). Un élément est fait si le compte le liste ou si le succès est achevé ; non lu, il est `UNKNOWN`. Chaque élément a au moins une action. | R15, `model/catalogue.md` |
| D51 | 2026-12-10 | Contenu validé (D24) : *Return to Out of the Shadows* et Maîtrise « Hors des ombres ». | `packs/gw2/seasons-of-the-dragons/` |
| D52 | 2026-12-10 | Partie de la phase 3 avancée : générateur de packs en Python sans dépendance (`builder/`). Fichiers générés dans `<pack>/generated/`, jamais modifiés à la main ; les fichiers manuels ne sont jamais écrits par le générateur et l'emportent en cas de conflit. Ce qui n'est pas sourcé est listé dans `generated/REVIEW.md`. | `ROADMAP.md`, I4, D47 |
| D53 | 2026-12-10 | Allège D24 pour le contenu généré : le propriétaire valide chaque modèle une fois, puis seulement les cas particuliers. | D24, D52 |
| D54 | 2026-12-10 | Modèles du générateur validés (D53) : histoire, récolte, événements et boss, puzzles et divers, missions instanciées, coffres, courses et aventures, cœurs et primes. | `builder/`, D52 |
| D55 | 2026-12-10 | Écart D35 tranché pour le méta final 5790 : les 23 métas « Return » et *End Conjecture* (5960) ; l'ID 9991 cité par le wiki est 5748. | D35, `packs/gw2/seasons-of-the-dragons/` |
| D56 | 2026-12-10 | L'unité de travail est la source : un wrapper générique par source alimente une base commune de tous les succès, d'où des règles tirent les packs. Le propriétaire valide le modèle de chaque source, et non le contenu ligne par ligne (remplace D24 et D53 sur ce point). Ordre : succès, puis coffres, puzzles et collections, puis objets légendaires. | `builder/`, D47, D52 |
| D57 | 2026-12-11 | Le wiki reste utilisé à faible volume, bien que son `robots.txt` (lu le 2026-12-11) demande aux robots d'éviter `/api.php`, `/index.php` et les requêtes sémantiques. Provisoire, en attendant l'accord du wiki (`TODO.md`). | D52, D56 |
| D58 | 2026-12-11 | Sobriété : les wrappers limitent au maximum la charge imposée aux services externes. Cache sans expiration par défaut, revérification avant retéléchargement, requêtes groupées, successives, espacées et plafonnées, arrêt au premier refus. | D57, `builder/` |
| D59 | 2026-12-11 | Modèles des sources validés (D56) : succès ; fiches et tableaux d'éléments ; objets légendaires. | `exploration/sources.md` |
| D60 | 2026-12-11 | Passage en phase 4 sans attendre la fin des phases 2 et 3 : d'abord la conception du moteur, soumise au propriétaire avant tout code. | ROADMAP, STATUS |
| D61 | 2026-12-11 | Licence open source MIT pour le travail du projet ; contenus de tiers exclus (`NOTICE`). | `LICENSE`, `NOTICE` |
| D62 | 2026-12-11 | Conception du moteur validée ; le code peut commencer (D60). | `ENGINE.md` |
| D63 | 2026-12-11 | Tranche Q37 : prochaine action choisie par critères ordonnés, le lieu courant passant avant les événements des autres cartes. Remplace la fonction de coût proposée, non calculable sans durées ni distances sourcées. | `ENGINE.md` §5, I4 |
| D64 | 2026-12-11 | Tranche Q38 et Q39. Une action dont la disponibilité est `UNKNOWN` (événement variable, limite non suivie) peut être proposée avec une réserve affichée. Un accès de portée compte se déduit de la progression d'un objectif qui l'exige ; le joueur peut corriger. Généralise D33. | `ENGINE.md` §3–4, R15 |
| D65 | 2026-12-11 | Tranche Q04–Q07, Q09 : données du compte. Retire l'état d'exécution `FAILED`. | `ENGINE.md` §8 |
| D66 | 2026-12-11 | Tranche Q15 et Q11 pour le moteur : TypeScript strict sans dépendance à l'exécution, module `engine/` indépendant ; recommandations non stockées ; OR-Tools écarté. | `ENGINE.md` §9 |
| D67 | 2026-12-11 | Écartée : déduire d'une étape d'histoire accessible que les précédentes le sont. Plusieurs extensions permettent de commencer par une étape avancée. L'ordre des étapes ne prouve donc rien sur les précédentes. | `ENGINE.md` §4, D64 |
| D68 | 2026-12-11 | Étapes d'histoire : lues dans l'API du personnage quand elle les liste ; sinon une seule question par épisode (toutes, certaines, aucune, plus tard). Une étape non listée reste `UNKNOWN`. | `ENGINE.md` §4, R15, `exploration/seasons-of-the-dragons.md` §1 |
| D69 | 2026-12-11 | Précise D63 : un événement n'est prioritaire que s'il fait avancer un objectif, ou un élément d'objectif, qu'aucune action faisable sans horaire ne fait avancer. | `ENGINE.md` §5 |
| D70 | 2026-12-11 | Tranche Q11 pour l'application web : TypeScript, Svelte, données locales dans IndexedDB. | `ARCHITECTURE.md`, `CLIENT.md` |
| D71 | 2026-12-11 | Confirme D26 et assouplit D25 : la clé principale reste dans le navigateur, saisie une seule fois, jusqu'à ce que le joueur l'oublie ; elle figure dans une URL pour le seul appel qui émet ou renouvelle le subtoken. | I2, `CLIENT.md` §7 |
| D72 | 2026-12-11 | Favoris : le joueur choisit les succès à réaliser d'abord. Le moteur propose parmi tous les succès, avec priorité aux favoris. L'application aide aussi à trouver les succès presque finis. | `CLIENT.md` §4–5 |
| D73 | 2026-12-11 | La première version couvre tous les succès, et non le seul pack *Saisons des dragons*. | D47, `CLIENT.md` §2 |
| D74 | 2026-12-11 | Précise D72, tranche Q42. Un favori est un succès ou un objet légendaire ; lui seul est marqué. Ses sous-étapes héritent de la priorité par calcul, et la perdent avec lui, sauf si un autre favori la leur donne. Un favori faisable passe avant le lieu courant. | `CLIENT.md` §4, D63 |
| D75 | 2026-12-11 | Révise D48 pour les liens vers Le Bus Magique : permis sans accord préalable, pour montrer à l'éditeur une maquette finie. Son formulaire de contact étant cassé, le propriétaire le contactera par Discord. L'interdiction d'extraire ou d'adapter son contenu demeure. | D48, `TODO.md` |
| D76 | 2026-12-11 | Carte du lieu dans l'application, en tuiles officielles de `tiles.guildwars2.com` (domaine ajouté à la CSP), agrandissable, sans bibliothèque. | `CLIENT.md` §3 et §7 |
| D77 | 2026-12-11 | Tranche Q11 : maquette hébergée gratuitement sur GitHub Pages (`mmaura.github.io`), sans domaine dédié ; mise en ligne possible avant l'accord du wiki, la collecte restant locale (D57). Risque admis pour la maquette : les sites de la même adresse partagent le stockage du navigateur, clé comprise. | `CLIENT.md` §10, D57, D71 |
| D78 | 2026-12-11 | But du joueur, « Je joue pour » : tout, points de succès ou or. Il classe les actions après les favoris. L'or se limite aux succès qui en rapportent (pièces, objets vendables à l'hôtel des ventes) ; les activités répétables restent écartées (D36). Prix relevés à heures fixes (I1). | `ENGINE.md` §5, `CLIENT.md` §3 |
| D79 | 2026-12-11 | La catégorie « Monuments : Guild Wars » (11), qui se gagne dans le premier jeu, n'est plus proposée d'office ; elle reste dans le codex et proposée en favori. | `builder/config/catalogue.json` |

## Questions ouvertes

| ID | Nature | Question | Contexte |
|---|---|---|---|
| Q12 | F | Permissions API GW2 nécessaires : liste à confirmer à chaque nouveau périmètre ; `account` requis par tout `/v2/account/*`. Constats : `exploration/api-access.md` §3. | `ARCHITECTURE.md` |
| Q16 | A | Créer un `README.md` de présentation (absent du dépôt) ? | — |
| Q25 | F, M | Reportée (D36). Objectifs périodiques (quotidien, hebdomadaire, annuel, répétable) : `RepeatPolicy` sur `Objective`, et `ObjectiveState` par période ? | `exploration/wintersday.md` |
| Q26 | M | Reportée (D36). Composition comptant les achèvements successifs d'un objectif périodique (3266, 4487) : comment l'exprimer ? | `exploration/wintersday.md` |
| Q27 | F, M | Reportée (D36). Fenêtre de disponibilité d'un objectif (festival, dates wiki sans heure) et rotation publiée à horizon limité (quotidiens connus la veille) : où les modéliser ? | `exploration/wintersday.md` |
| Q28 | F, M | Reportée (D36). Progression pondérée à poids inconnus (6057, points par activité) : représentable, ou estimation `ESTIMATED` obligatoire ? | `exploration/wintersday.md` |
| Q29 | A | Reportée (D36). Fonctionnel : pour un objectif périodique ou répétable, que signifie « le faire » — une fois, à chaque période, jusqu'au maximum ? Choix du joueur ? | `exploration/wintersday.md`, VISION |
| Q30 | F, M | Reportée (D29). Objectif « posséder un objet » (Conflux 93105) : sorte d'`Objective` à part entière ? Validation par l'armurerie légendaire, par le succès `ItemSet` 9895 (mise à jour différée), ou les deux ? | `exploration/conflux.md` |
| Q31 | M | Reportée (D29). Arbre de fabrication : déclaré explicitement dans le pack, ou déduit par le moteur des effets `RESOURCE` des actions (chaînage arrière, besoins nets moins quantités possédées) ? | `exploration/conflux.md`, I5 |
| Q32 | M | Reportée (D29). Un objectif peut-il produire une ressource (récompense de 5220) ? `TheoreticalEffect` est aujourd'hui rattaché à `Action` seule. | `exploration/conflux.md` |
| Q33 | F, M | Reportée (D29). Effets probabilistes (butin aléatoire, résultat de forge) à taux non sourcé : quantité `UNKNOWN`, fourchette `ESTIMATED`, ou exclusion de la planification ? | `exploration/conflux.md`, Q28 |
| Q35 | F | Source de la liste complète des événements de carte : `/v2/events` a répondu 503 le 2026-12-10. | D47 |
