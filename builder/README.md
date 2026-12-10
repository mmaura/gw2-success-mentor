# Générateur de packs (D52)

Python ≥ 3.11, bibliothèque standard. Depuis `builder/` :

```
python3 -m progression_builder config/seasons-of-the-dragons.json            # contrôle, sans écrire
python3 -m progression_builder config/seasons-of-the-dragons.json --write    # écrit <pack>/generated/
python3 -m unittest discover -s tests
```

`--refresh` retélécharge les sources (API publique et wiki) ; `--offline` n'utilise que le cache `samples/builder/`.
Un pack en erreur n'est jamais écrit.
