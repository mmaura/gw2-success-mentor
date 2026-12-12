# Récompenses garanties des activités (lot E, D88) (D19)

Collecte du 2026-12-12. Sources : **WIKI** (pages de 5 activités), **WIKI-DATA** (sous-objets sémantiques `Rewarded item`, `action=ask`, pour les 69 pages d'activité à horaire de D95).
Les fractales sont hors champ : leurs récompenses sont celles des quotidiennes, déjà au catalogue (D96). Constats d'exploration, pas données de pack (I4).

## 1. Constats

### Forme sur le wiki
- Le modèle `{{rewards item}}` affiche la ligne et crée un sous-objet : `Rewards item`, `Rewarded by` (la page), `Has rewarded item quantity` (« 2 », « 1-3 », « 15-75 »), `Has rewarded item chance`, `Has rewarded item notes`, `Has availability`. Le builder lit déjà ces propriétés pour les objets (`wrappers/wiki_rewards.py`).
- **`chance` vaut `Guaranteed` par défaut** : « garanti » veut dire « non marqué comme chance ». Autres valeurs : `Chance` (341 lignes), et pour les convergences `Gold daily`, `Silver first-time`…
- Beaucoup de pages décrivent leurs récompenses en texte libre ou avec `{{item icon}}`, qui ne crée aucune donnée : *Defeat Tequatl the Sunless* (« Dragon Chest once a day per character »), *Casino Blitz* (section « Guaranteed rewards » en `{{item icon}}`), *Triple Trouble*.

### Couverture (69 pages)
- 35 pages ont au moins une ligne garantie (214 lignes) ; 34 n'en ont aucune, dont Tequatl, Triple Trouble, Casino Blitz, la Bataille de l'Arche du Lion, les trois *White Mantle Control*.
- Lignes garanties : 53 avec une fourchette, 44 avec une note. Les notes portent la condition, en texte libre : « once per day per account » (7), « Failure », « Event failure », « Challenge Mode bonus chests », « With 25% participation », effet d'une maîtrise.
- Coffre du héros d'une carte (*Hero's Choice Chest*) : sur 15 pages, la limite quotidienne seulement dans la note.
- Le contexte d'une ligne n'est pas une donnée : palier atteint (Bataille de Tarir, tableau à 4 paliers), mode normal ou CM et échec (convergences), d'où des lignes en double sur une même page.

## 2. Conséquences pour le lot E
- Source possible : les sous-objets, avec la condition lue dans la note. Les 34 pages sans données n'ont rien à afficher, faute de source structurée (I4).
- Décision : D97.
