# État du projet

**Mise à jour :** 2026-12-11

## Phase
Phase 4 — moteur de planification, conçu (D62), à coder. Les phases 2 et 3 restent ouvertes (`TODO.md`).

## Acquis
- Modèle conceptuel validé : `model/` (D40). Format des packs : D41, D43.
- Pack *Saisons des dragons* complet en structure : 24 métas, 294 objectifs, 312 actions (`packs/gw2/seasons-of-the-dragons/`).
- Builder Python (`builder/README.md`) : wrappers par source, générateur du pack, bases de tous les succès et des objets légendaires.
- Modèle des sources : `exploration/sources.md` (D59).

## Prochaine étape
Coder le moteur selon `ENGINE.md` (D62).
Moteur `engine/` (Node ≥ 22.18, `npm ci` puis `npm test`) : lot 1 fait (état, accès, classes d'action : `situation()`). Suivent le lot 2, choix (`ENGINE.md` §4–5), puis le lot 3, explications (§6). Entrée : `dist/packs/<id>.json` (`python3 -m progression_builder.compile`).

À savoir :
- **Aucune durée estimée** dans le pack ; une estimation non sourcée relève de I4.
- **Nombreux accès `MANUAL`** : 77 étapes d'histoire, dont 44 ouvertes par une autre action du pack (`unlocks`) ; les autres à confirmer par le joueur ; vérification par l'API non étudiée.
- **54 actions incomplètes** (`generated/REVIEW.md`) ; certaines n'ont pas de lieu.
- Objets légendaires : bases prêtes, mais modèle non étendu (Q30–Q33).
