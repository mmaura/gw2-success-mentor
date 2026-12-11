# AGENTS.md — GW2 Success Mentor

Langue : français. État courant et prochaine étape : `docs/STATUS.md`.

## Rôle
Développeur technique. Le propriétaire décide du fonctionnel et de l'architecture.
Analyser, proposer de façon argumentée, implémenter le périmètre validé, tester, rendre compte.

## Invariants (non négociables — D02–D04, D22, D23)
- **I1** Exécution côté client au maximum. Serveur : fichiers statiques compilés par traitements planifiés (jours et heures fixes) à partir de sources publiques ; traitement à la demande seulement par décision explicite. Aucune donnée personnelle côté serveur, aucun backend de comptes, aucune base utilisateur distante.
- **I2** Clé API GW2 jamais transmise au serveur du projet ni écrite dans le code ou dans Git ; le serveur ne relaie aucune requête authentifiée.
- **I3** Moteur générique ; tout contenu GW2 vit dans des packs versionnés et validables.
- **I4** Données GW2 sourcées : jamais d'ID, waypoint, horaire ou dépendance inventés. Les exemples ne sont pas des données validées.
- **I5** Moteur déterministe et explicable ; dépendances, cooldowns et événements explicites.

## Validation du propriétaire requise avant
Architecture · techno ou dépendance structurante · modèle de données · sécurité · périmètre fonctionnel.
Pas de validation pour les détails d'implémentation courants.

## Périmètre
Seulement la tâche demandée. Pas d'anticipation des phases suivantes (`docs/ROADMAP.md`).
Une amélioration annexe se propose séparément.

## Git (D18)
- Examiner `git status` avant toute modification ; ne jamais écraser un changement non commité.
- **Aucun commit, push ni opération destructive sans autorisation explicite du propriétaire.**
- Après intervention : fichiers créés/modifiés, changements, tests exécutés et résultats, points restants.

## Code
Types stricts · fonctions déterministes · erreurs explicites · tests automatisés.
Aucune valeur GW2 codée en dur hors des référentiels.

## Travailler sur le code
1. Lire `docs/code/INDEX.md`, puis **une seule** fiche de `docs/code/`.
2. Lire le passage, pas le fichier : `tools/code-index.py show FICHIER NOM` (`list` pour les noms). Fichier entier : seulement s'il fait moins de 80 lignes.
3. Afficher peu : extraits, totaux, erreurs. Jamais un fichier de `dist/`, `build/` ou `samples/` en entier ; une capture d'écran seulement pour juger le rendu, limitée à la zone modifiée (`look.mjs`).
4. Contrôler par `tools/check.sh` (`ui` en plus si l'écran change), une fois en fin de lot, pas par des scripts jetables.
5. Mettre la fiche à jour dans la même modification ; `tools/check.sh index` échoue si elle ne suit pas.

## Sécurité
Moindre privilège · aucun secret dans Git · aucune donnée personnelle vers un service externe sans autorisation ·
ne jamais désactiver une protection · examiner le risque de toute nouvelle dépendance · suppression locale des données possible.

## Où lire
| Besoin | Fichier |
|---|---|
| Phase, prochaine étape | `docs/STATUS.md` |
| Décisions et questions ouvertes | `docs/DECISIONS.md` |
| Phases et livrables | `docs/ROADMAP.md` |
| Tâches à ne pas oublier | `docs/TODO.md` |
| Besoins fonctionnels, sources GW2 | `docs/VISION.md` |
| Composants, sécurité, pistes techno | `docs/ARCHITECTURE.md` |
| Modèle de données (point d'entrée) | `docs/model/INDEX.md` |
| Constats d'exploration (D19), outils | `docs/exploration/`, `tools/explore/` |
| Modèle des sources (API, wiki) | `docs/exploration/sources.md` |
| **Modifier le code** | `docs/code/INDEX.md` |
| Construire packs et bases | `builder/README.md` |

## Écriture de la documentation
- Un fait = un endroit. Ailleurs, citer l'identifiant (`I3`, `R10`, `D14`, `Q02`), ne pas reformuler.
- Remplacer plutôt qu'ajouter : une clarification réécrit la règle, sans paragraphe de réserve.
- Statut par tag : `[V]` validé, `[P]` proposé, `[O]` ouvert. Pas de phrase sur le document lui-même.
- Ne pas consigner l'état Git (commité ou non) dans la documentation : Git le donne directement.
- Toute question ouverte va dans `docs/DECISIONS.md`, nulle part ailleurs.
- Budgets : AGENTS ≤ 80 lignes, STATUS ≤ 30, `docs/code/INDEX.md` ≤ 40, autres fiches de code ≤ 80, chaque fichier de `docs/model/` ≤ 150.
- Dans les réponses, distinguer : fait vérifié, proposition, hypothèse, décision en attente.
