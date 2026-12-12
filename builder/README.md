# Générateur de packs (D52)

Python ≥ 3.11, bibliothèque standard. Depuis `builder/` :

```
python3 -m progression_builder config/seasons-of-the-dragons.json            # contrôle, sans écrire
python3 -m progression_builder config/seasons-of-the-dragons.json --write    # écrit <pack>/generated/
python3 -m progression_builder.base                                          # base de tous les succès, dans build/base/
python3 -m progression_builder.objects                                       # objets légendaires et composants, dans build/base/
python3 -m progression_builder.compile                                       # compile les packs et le catalogue, dans dist/
python3 -m unittest discover -s tests
```

`wrappers/` : un module par source, sans connaissance d'un contenu particulier. `base.py` : base commune. `generate.py` : règles du pack.

Les sources restent en cache dans `samples/builder/` (D58). `--max-age 7` revérifie les données de plus de 7 jours ; `--budget` plafonne les requêtes (200 par défaut) ; `--offline` n'en fait aucune ; `--prices` relève les prix du jour (D78).
Une donnée connue qui disparaît de sa source (404) arrête l'exécution : l'ancienne est conservée, jamais effacée.
Les dates `checked` du contenu généré sont celles du cache. `gameBuild` (`pack.json`) se change à la main, après relecture du contenu manuel ; avec `--max-age`, le générateur signale un écart.
Un pack en erreur n'est jamais écrit. Après un arrêt sur le plafond, relancer reprend où la collecte s'est arrêtée.

Sur un nouveau poste, le cache est vide : la première exécution interroge les services externes, et les tests de référence sont ignorés tant que `samples/builder/` n'existe pas.

Le catalogue publie tous les succès (D80), sans guide. Ceux qui ne sont pas proposés d'office (`dormant`), les périodes et les festivals (D81) : `config/catalogue.json`. Une compilation en ligne relit chaque jour la liste des succès et des catégories.
Chambre forte du sorcier (D84) : `dist/vault/`, devise dans `config/vault.json` ; saison, objectifs et récompenses relus chaque jour. Activités qui font avancer chaque objectif (D92) : règles et alias du wiki dans `config/vault-matches.json` ; relecture dans `build/vault/MATCHES.md`. Un alias que sa page ne confirme plus arrête la compilation.
Activités (lot E) : `dist/activities/`, tirées de la minuterie d'événements du wiki ; types, traits et entrées écartées dans `config/activities.json`.

Événements d'un pack : `config/events.json` donne leur page du wiki ; la compilation en tire le nom officiel (API) et la suite.

Origines d'objets consignées à la main : `config/origins.json`. Modèle des sources : `docs/exploration/sources.md`.
