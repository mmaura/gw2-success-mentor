# État du projet

**Mise à jour :** 2026-12-13

## Phase
Phase 5 — application web (`CLIENT.md`). Moteur écrit (D62). Les phases 2 et 3 restent ouvertes (`TODO.md`).

## Acquis
- Modèle conceptuel validé : `model/` (D40). Format des packs : D41, D43.
- Pack *Saisons des dragons* complet en structure : 24 méta-succès, 294 objectifs, 312 actions (`packs/gw2/seasons-of-the-dragons/`).
- Builder Python (`builder/README.md`) : wrappers par source, générateur du pack, bases de tous les succès et des objets légendaires.
- Modèle des sources : `exploration/sources.md` (D59).

## Prochaine étape
Phase 5 : l'application répond par une activité selon un mode (D87, D88). Lots de D90 : A lecture du compte (D89) fait ; B activité dans le modèle fait (D92) ; C chambre forte → activités fait (D93) ; D modes fait (D94) ; **E contenus** fait : méta-événements, world boss, convergences (D95), fractales (D96), récompenses garanties (D97), page « Horaires » et noms français (D98) ; revue des propositions en *Routine* (D99) ; légendaires (Q30–Q33) reportés. Restent ensuite : essai en jeu (délai de l'API, D89), Réglages, anglais.
Maquette en ligne : `https://mmaura.github.io/gw2-success-mentor/` (D77) ; mise à jour par `tools/publish.sh --push`, sur accord du propriétaire.
Lancer : `dist/` compilé, puis dans `client/` `npm ci`, `npm run build`, `npm run preview` (`http://localhost:4173`). Contrôle : `tools/check.sh`.
Moteur `engine/` (Node ≥ 22.18, `npm ci` puis `npm test`) : les trois lots sont faits (`recommend()` : état, choix, question, explications). Essai : `node tools/report.ts ach-5790,ach-8780` (favoris). Entrée : `dist/` (`python3 -m progression_builder.compile`).

À savoir :
- **Aucune durée estimée** dans le pack ; une estimation non sourcée relève de I4.
- **Nombreux accès `MANUAL`** : 77 étapes d'histoire, dont 44 ouvertes par une autre action du pack (`unlocks`) ; les autres à confirmer par le joueur ou lues dans l'API (D68) ; épisodes des saisons 2 à 4 déduits des extensions (D85).
- **54 actions incomplètes** (`generated/REVIEW.md`) ; certaines n'ont pas de lieu.
- **Points de passage** classés à vol d'oiseau, sans le relief ; certains lieux sont inconnus ou à vérifier en jeu (`TODO.md`).
- **Prix** de l'or (D78) relevés à la main ; coffres liés estimés, valeur basse (D82) ; aucun gain rapporté à la difficulté.
- **Festivals** (D83) : dates du wiki sans heure ; Poisson d'avril et Gnashbash sans dates, toujours « incertains » ; seules les catégories quotidiennes et hebdomadaires sont rattachées.
- Objets légendaires : bases prêtes, mais modèle non étendu (Q30–Q33).
