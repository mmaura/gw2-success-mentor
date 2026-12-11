# État du projet

**Mise à jour :** 2026-12-11

## Phase
Phase 5 — application web, conçue (D74). Moteur écrit (D62). Les phases 2 et 3 restent ouvertes (`TODO.md`).

## Acquis
- Modèle conceptuel validé : `model/` (D40). Format des packs : D41, D43.
- Pack *Saisons des dragons* complet en structure : 24 métas, 294 objectifs, 312 actions (`packs/gw2/seasons-of-the-dragons/`).
- Builder Python (`builder/README.md`) : wrappers par source, générateur du pack, bases de tous les succès et des objets légendaires.
- Modèle des sources : `exploration/sources.md` (D59).

## Prochaine étape
Phase 5 : coder l'application selon `CLIENT.md` §10, en commençant par le lot 1 (catalogue et favoris).
Moteur `engine/` (Node ≥ 22.18, `npm ci` puis `npm test`) : les trois lots sont faits (`recommend()` : état, choix, question, explications). Essai : `node tools/report.ts ach-5790`. Entrée : `dist/packs/<id>.json` (`python3 -m progression_builder.compile`).

À savoir :
- **Aucune durée estimée** dans le pack ; une estimation non sourcée relève de I4.
- **Nombreux accès `MANUAL`** : 77 étapes d'histoire, dont 44 ouvertes par une autre action du pack (`unlocks`) ; les autres à confirmer par le joueur  ou lues dans l'API (D68).
- **54 actions incomplètes** (`generated/REVIEW.md`) ; certaines n'ont pas de lieu.
- Objets légendaires : bases prêtes, mais modèle non étendu (Q30–Q33).
