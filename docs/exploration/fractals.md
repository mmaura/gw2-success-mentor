# Fractales comme activités (Q46, lot E) (D19)

Collecte du 2026-12-12. Sources : **WIKI-FR** (`Fractales des Brumes`), **WIKI** (`Fractals of the Mists`, `Template:Fractal info`, `Template:Daily Fractal Schedule`, liens entre langues des pages de fractale), **API** (succès du catalogue compilé).
Outil : `tools/explore/fetch-wiki.sh` (`WIKI_API` et `OUT` pour le wiki français). Constats d'exploration, pas données de pack (I4).

## 1. Constats

### Liste et échelles
- WIKI `Template:Fractal info` : 25 fractales, chacune avec ses 4 échelles (100 au total, sans doublon). Il inclut *Solitary Throne* (ajoutée le 2026-09-15) et *Kinfall* (2025-06-03). Les tableaux de `Fractals of the Mists` sont produits par ce modèle.
- WIKI-FR : 24 fractales et l'Observatoire de Gardebrume. *Solitary Throne* manque. Les échelles datent d'avant le 2026-09-15 : Volcanique 01, 19, 28, 52, 92 contre 1, 28, 52, 91 sur WIKI ; certaines fractales ont 5 échelles. **Les échelles de WIKI-FR ne sont plus justes.**
- Noms français, par les liens entre langues (`prop=langlinks`) : 21 pages anglaises pointent vers leur page française ; 3 autres ne sont liées que depuis la page française (*Boss de la Fusion*, *Fractale du deuil du foyer*, *Fractale de la Tour solitaire*). Total : 24 sur 25. *Solitary Throne* n'a pas de lien vers une page française. Les titres de page ont parfois « Fractale » en tête et parfois non (*Chaos (fractale)*, *Cauchemars*).
- Jour ou nuit, par fractale : WIKI et WIKI-FR. Inutile pour l'instant.

### Accès
- WIKI : on entre par l'Observatoire de Gardebrume, depuis le portail asura de l'Arche du Lion. Le niveau est ajusté à 80.
- Aucun horaire : une fractale se fait à tout moment.

### Désignation par les succès (API)
- « Daily Tier N &lt;fractale&gt; » (100 succès) : les 25 noms sont exactement ceux de `Template:Fractal info`.
- « Daily Recommended Fractal—Scale N » (64) : la fractale y est désignée par son échelle. Il faut donc la table des échelles, qui a changé le 2026-09-15.
- « &lt;fractale&gt; Challenge Mote » : dans le catalogue, sans relevé complet ici.
- « Fractal Scale N » (100 objectifs de ach-2191) : une échelle par objectif.
- Le programme des quotidiennes est déjà lu par le compte (D94). La rotation sur 15 jours du WIKI (`Template:Daily Fractal Schedule`) n'est donc pas utile au moteur.

## 2. Conséquences pour le lot E
- Source des échelles : `Template:Fractal info` (WIKI), car WIKI-FR est en retard. Noms français : WIKI-FR quand ils existent, sinon anglais, comme D95.
- L'activité d'une fractale n'a pas d'horaire. Le modèle le permet : `EventDefinition` `0..1` (`model/cardinalities.md`).
- Décision : D96.
