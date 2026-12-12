# État du projet

**Mise à jour :** 2026-12-12

## Phase
Phase 5 — application web (`CLIENT.md`). Moteur écrit (D62). Les phases 2 et 3 restent ouvertes (`TODO.md`).

## Acquis
- Modèle conceptuel validé : `model/` (D40). Format des packs : D41, D43.
- Pack *Saisons des dragons* complet en structure : 24 métas, 294 objectifs, 312 actions (`packs/gw2/seasons-of-the-dragons/`).
- Builder Python (`builder/README.md`) : wrappers par source, générateur du pack, bases de tous les succès et des objets légendaires.
- Modèle des sources : `exploration/sources.md` (D59).

## Prochaine étape
Phase 5 : coder l'application selon `CLIENT.md` §10. Lots 1 et 2 faits, codex du lot 3 compris, puis journal, guides liés, carte, but du joueur (D78, D79), tous les succès (D80), quotidiens et hebdomadaires proposés (D81), or estimé des coffres (D82), festivals (D83), chambre forte du sorcier (D84), refonte de l'interface (D86, lot interface : menu, deux zones, téléphone) ; suite de D86 : type de jeu « tâches répétitives », puis horaires des world boss et métas (Q35) ; ensuite essai en jeu (dont Q36), reste du lot 3 (Réglages, anglais).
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
