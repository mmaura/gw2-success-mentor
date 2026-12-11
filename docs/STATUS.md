# État du projet

**Mise à jour :** 2026-12-11

## Phase
Phase 4 — moteur de planification, à concevoir (D60). Les phases 2 et 3 restent ouvertes (`TODO.md`).

## Acquis
- Modèle conceptuel validé : `model/` (D40). Format des packs : D41, D43.
- Pack *Saisons des dragons* complet en structure : 24 métas, 294 objectifs, 312 actions (`packs/gw2/seasons-of-the-dragons/`).
- Builder Python (`builder/README.md`) : wrappers par source, générateur du pack, bases de tous les succès et des objets légendaires.
- Modèle des sources : `exploration/sources.md` (D59).

## Prochaine étape
Soumettre la conception du moteur, **sans code** : ce qu'il calcule, comment il choisit la prochaine action, ce qu'il explique.
1. Trancher les questions reportées en phase 4 : Q04–Q07, Q09 ; puis Q11 (techno du moteur) et Q15.
2. S'appuyer sur le pack *Saisons des dragons* comme cas d'essai.

À savoir pour la conception :
- **Aucune durée estimée** dans le pack ; une estimation non sourcée relève de I4.
- **Nombreux accès `MANUAL`** : environ 70 étapes d'histoire à confirmer par le joueur ; vérification par l'API non étudiée.
- **54 actions incomplètes** (`generated/REVIEW.md`) ; certaines n'ont pas de lieu.
- Contenu lu = fichiers manuels + générés, le manuel l'emporte (`load_manual` et `merge`, `builder/progression_builder/__main__.py`) ; pas encore de pack compilé (D41).
- Objets légendaires : bases prêtes, mais modèle non étendu (Q30–Q33).
