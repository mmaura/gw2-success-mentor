# Accès à l'API depuis le navigateur : CORS et subtokens (Q12–Q14, D19)

Tests du 2026-12-09, script `tools/explore/check-api-access.sh` (curl, origine simulée `https://example.org`).
Source **API** ; règle du navigateur : standard *Fetch* du WHATWG (en-têtes « CORS-safelisted »).
Non testé dans un navigateur réel.

## 1. CORS (Q13)

| Test | Résultat |
|---|---|
| `OPTIONS` (préflight) sur `/v2/account`, avec `Access-Control-Request-Headers: authorization` | **404**, aucun en-tête CORS |
| `OPTIONS` sur `/v2/build` (public) | **404**, aucun en-tête CORS |
| `GET` public avec `Origin` | 200, `Access-Control-Allow-Origin: *` |
| `GET` authentifié par `?access_token=` avec `Origin` | 200, `Access-Control-Allow-Origin: *` |

- *Fetch* : `Authorization` n'est pas un en-tête « CORS-safelisted » ; son ajout impose un préflight.
- Conséquence : depuis le navigateur, l'en-tête `Authorization` échoue (préflight refusé) ; seul le paramètre `?access_token=` fonctionne,
  sans préflight. La clé ou le subtoken figure alors dans l'URL de chaque requête.

## 2. Subtokens (Q14)

`/v2/createsubtoken?permissions=…&expire=…&urls=…`, authentifié par la clé, renvoie un JWT (HS256, environ 250 caractères).
Charge utile lisible : `iat`, `exp`, `permissions`, `sub` (identifiant opaque).

| Test | Résultat |
|---|---|
| Permissions `account,progression` | `/v2/account` 200 ; `/v2/account/wallet` **403** « *requires scope wallet* » |
| `urls=/v2/account/achievements` | ce point 200 ; `/v2/account` **403** |
| Subtoken émis depuis un subtoken, `wallet` et 30 jours demandés | émis ; droits et expiration **plafonnés** à ceux du parent |
| Expiration passée | émis, puis **401** à l'usage |
| Permission inconnue (`foo`) | ignorée sans erreur |
| Sans `expire` | émis, expiration à **30 jours** |
| `expire` à 90, 365, 3 650 jours (`check-subtoken.sh`) | 90 et 365 respectés ; 3 650 **plafonné à 365 jours** |
| Droits D26 (`account,progression,characters,inventories,wallet,unlocks,wvw`) | 200 sur les 9 points des cas d'étude ; `/v2/commerce/transactions` **403** |
| `tokeninfo` d'un subtoken | nom et permissions de la clé mère ; ni type, ni expiration |
| `createsubtoken` | GET, utilisable par `?access_token=` : émission possible depuis le navigateur |

- Aucune révocation d'un subtoken avant son expiration n'est exposée par l'API : seule la suppression de la clé mère est possible (site du compte ArenaNet).
  Constat négatif, non prouvé par un test.

## 3. Permissions (Q12)

| Constat | Source |
|---|---|
| `progression` sans `account` : `/v2/account/achievements` **403** « *requires scope account* » | test §2 |
| `account` est requis par tous les points `/v2/account/*` testés | tests §2 et cas d'étude |
| Points utilisés par les cas d'étude : `account`, `progression`, `characters`, `inventories`, `wallet`, `unlocks`, `wvw` | `conflux.md`, `return-to-dragonfall.md` |
| Inutilisés à ce jour : `tradingpost`, `guilds`, `builds`, `pvp` | idem |

## 4. Extensions possédées (CPT, 2026-12-09)
`/v2/account` (`access`) n'affiche pas `HeartOfThorns`, alors que le compte a accompli des étapes d'histoire qui l'exigent selon WIKI. Une extension absente de `access` est donc `UNKNOWN`, jamais « non possédée » (R15).
