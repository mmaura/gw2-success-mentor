# Outils d'exploration (jetables)

**Ce ne sont pas des outils de production.** Ils servent à confronter le modèle conceptuel aux données réelles (D19).
Le Data Builder est `builder/` : l'utiliser pour toute collecte, il limite la charge des services externes (D58).

| Script | Source | Clé | Sortie |
|---|---|---|---|
| `fetch-public.sh` | API GW2 publique | non | `samples/public/` |
| `fetch-account.sh` | API GW2 du compte | oui | `samples/account/` |
| `fetch-map.sh MAP_ID` | API GW2 publique (`/v2/continents`) : waypoints, points d'intérêt | non | `samples/public/map-<id>.json` |
| `fetch-wiki-raw.sh "Titre" …` | Page JSON brute du wiki (ex. `Widget:Event timer/data.json`) | non | `samples/wiki-raw/` |
| `check-api-access.sh` | CORS (préflight) et subtokens (Q13, Q14) ; n'affiche aucun jeton | oui | sortie standard |
| `check-subtoken.sh [JOURS]` | Émission d'un subtoken selon D26, usage, durée maximale ; n'affiche aucun jeton | oui | sortie standard |
| `analyze-return.py` | Croise pages « Return to … », API et compte | — | `samples/analysis/` |
| `fetch-wiki.sh "Titre" …` | API MediaWiki du wiki officiel | non | `samples/wiki/` |
| `pack-essai/check-pack.py PACK SUCCÈS CARTE` | Essai de format de pack (Q03, Q10) sur Return to Dragonfall | non | sortie standard |
| `check-gw2-pack.py DOSSIER` | Contrôle d'un pack réel (D41, D43, D35) ; remplacé par le contrôle de `builder/`, ne connaît pas les fichiers générés | non | sortie standard |

Dépendances : `bash`, `curl`, `jq`, `python3` (bibliothèque standard). Lancer `python3 -I`.
Collections API : liste d'ID puis lots `?ids=`, exhaustivité contrôlée (la pagination `?page=` s'est révélée non stable).

## Règles
- `samples/` est ignoré par Git. `samples/account/` contient des données personnelles : à supprimer après usage (`rm -rf samples/account/`).
  **Ne pas effacer `samples/builder/`** : c'est le cache du builder ; le reconstruire solliciterait à nouveau le wiki (D58).
- Clé API : variable `GW2_API_KEY`, sinon `~/.config/gw2-success-mentor/api-key` (hors dépôt, mode 600). Jamais dans le dépôt (I2).
- Débit : 0,3 s entre requêtes API (limite 300/min par IP) ; 1 s pour le wiki.
- Conditions d'utilisation : API soumise aux *Content Terms of Use* d'ArenaNet ; contenu du wiki sous GFDL.
  Sites tiers (ex. gw2timer.com) exclus tant que leurs conditions ne sont pas vérifiées.
