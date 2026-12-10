# Générateur de packs (D52)

Python ≥ 3.11, bibliothèque standard. Depuis `builder/` :

```
python3 -m progression_builder config/seasons-of-the-dragons.json            # contrôle, sans écrire
python3 -m progression_builder config/seasons-of-the-dragons.json --write    # écrit <pack>/generated/
python3 -m progression_builder.base                                          # base de tous les succès, dans build/base/
python3 -m unittest discover -s tests
```

`wrappers/` : un module par source, sans connaissance d'un contenu particulier. `base.py` : base commune. `generate.py` : règles du pack.

`--refresh` retélécharge les sources (API publique et wiki) ; `--offline` n'utilise que le cache `samples/builder/`.
Un pack en erreur n'est jamais écrit.
