"""Base des objets légendaires : python3 -m progression_builder.objects [--offline] [--budget N]

Descend de chaque objet de l'armurerie légendaire vers ses composants. Écrit `build/base/objects.json`
et `build/base/OBJECTS.md`. Reprise possible après un arrêt : ce qui a été lu reste en cache (D58).
"""
from __future__ import annotations

import argparse
import json
import sys
from collections.abc import Iterator
from pathlib import Path
from typing import Any

from .sources import SourceError, Sources
from .wrappers.achievements import Achievements
from .wrappers.recipes import Recipes
from .wrappers.wiki_recipes import ForgeRecipes
from .wrappers.wiki_rewards import Rewards
from .wrappers.wiki_vendors import Vendors

ROOT = Path(__file__).resolve().parents[2]
LANGS = ("fr", "en")


class Items:
    def __init__(self, src: Sources) -> None:
        self.src, self.known, self.data = src, set(src.api("/v2/items")), {l: {} for l in LANGS}

    def load(self, ids: set[int]) -> None:
        todo = sorted((ids & self.known) - set(self.data["en"]))
        for l in LANGS:
            self.data[l].update(self.src.api_ids("/v2/items", todo, l))

    def tradable(self, i: int) -> bool:
        """Achetable au comptoir : ni lié au compte, ni à l'âme."""
        item = self.data["en"].get(i)
        return item is not None and not {"AccountBound", "SoulbindOnAcquire"} & set(item["flags"])


def recipes_of(i: int, recipes: Recipes, forge: ForgeRecipes) -> Iterator[list[dict[str, Any]]]:
    """Ingrédients de chaque façon de fabriquer un objet."""
    for r in [*recipes.by_output.get(i, []), *forge.by_output.get(i, [])]:
        yield r["ingredients"]


def descend(recipes: Recipes, forge: ForgeRecipes, items: Items) -> set[int]:
    """Tous les objets atteints, niveau par niveau."""
    reached: set[int] = set()
    level = set(recipes.legendary)
    while level:
        items.load(level)
        # Un légendaire est toujours décomposé ; un composant achetable n'est pas décomposé par la forge : le comptoir suffit.
        forge.load({i for i in level if i in recipes.legendary or (i in items.known and not items.tradable(i))})
        reached |= level
        below = {x["id"] for i in level for ing in recipes_of(i, recipes, forge) for x in ing if x.get("type", "Item") == "Item" and "id" in x}
        level = below - reached
    return reached


def build(src: Sources, origins: dict[str, list[dict[str, Any]]]) -> tuple[list[dict[str, Any]], Vendors]:
    recipes, forge, items = Recipes(src), ForgeRecipes(src), Items(src)
    reached = descend(recipes, forge, items)
    pages = {x["id"]: x["name"] for rs in forge.by_output.values() for r in rs for x in r["ingredients"] if "id" in x}
    out = []
    for i in sorted(reached):
        rec: dict[str, Any] = {"id": i}
        if i in items.known:
            item = items.data["en"][i]
            rec |= {"name": {l: items.data[l][i]["name"] for l in LANGS}, "type": item["type"], "rarity": item["rarity"], "tradable": items.tradable(i)}
        if i in recipes.legendary:
            rec["legendary"] = recipes.legendary[i]
        for key, table in (("craft", recipes.by_output), ("forge", forge.by_output)):
            if i in table:
                rec[key] = table[i]
        out.append(rec)
    # Vendeurs : seulement pour ce qui n'a ni recette utile ni comptoir. La page wiki est celle que citent les recettes.
    by_id = {r["id"]: r for r in out}
    wanted = {i: pages.get(i) or by_id[i]["name"]["en"] for r in out for i in ([r["id"]] if not r.get("craft") and not r.get("forge") else complete(r["id"], by_id))
              if i in by_id and "name" in by_id[i] and not by_id[i]["tradable"] and by_id[i]["name"]["en"]}
    vendors = Vendors(src)
    vendors.load(set(wanted.values()))
    for i, page in wanted.items():
        if offers := vendors.offers.get(page):
            by_id[i]["vendors"] = offers
    # Autres origines : récompenses de succès (API), origines consignées à la main, puis récompenses du wiki.
    for a in Achievements(src).all().values():
        for x in a.get("rewards", []):
            if x["type"] == "Item" and x["id"] in by_id:
                by_id[x["id"]].setdefault("origins", []).append({"how": "ACHIEVEMENT", "achievement": a["id"], "count": x["count"]})
    for i, known in origins.items():
        by_id[int(i)].setdefault("origins", []).extend(known)
    lost = {i for r in out if "legendary" in r for i in complete(r["id"], by_id) if "name" in by_id[i] and by_id[i]["name"]["en"]}
    named = {i: pages.get(i) or by_id[i]["name"]["en"] for i in lost}
    found = Rewards(src).load(sorted(set(named.values())))
    for i, page in named.items():
        if found[page]:
            by_id[i].setdefault("origins", []).extend(found[page])
    return out, vendors


def complete(i: int, by_id: dict[int, dict[str, Any]], path: tuple[int, ...] = ()) -> set[int]:
    """Composants sans origine connue, pour la façon de fabriquer qui en laisse le moins."""
    rec = by_id.get(i)
    if rec is None or "name" not in rec:
        return {i}
    if rec["tradable"] or rec.get("vendors") or rec.get("origins"):
        return set()
    best: set[int] | None = None
    for r in [*rec.get("craft", []), *rec.get("forge", [])]:
        parts = [x for x in r["ingredients"] if x.get("type", "Item") == "Item" and "id" in x]
        if i in path or any(x["id"] in path or x["id"] == i for x in parts):
            continue  # recette qui se contient elle-même
        lost = set().union(*(complete(x["id"], by_id, (*path, i)) for x in parts))
        if best is None or len(lost) < len(best):
            best = lost
    return {i} if best is None else best


def report(records: list[dict[str, Any]]) -> str:
    by_id = {r["id"]: r for r in records}
    legends = [r for r in records if "legendary" in r]
    gaps = {r["id"]: complete(r["id"], by_id) for r in legends}
    bare = [r for r in legends if gaps[r["id"]] == {r["id"]}]
    full = [r for r in legends if not gaps[r["id"]]]
    partial = [r for r in legends if r not in bare and r not in full]
    missing: dict[int, int] = {}
    for r in partial:
        for i in gaps[r["id"]]:
            missing[i] = missing.get(i, 0) + 1
    name = lambda i: by_id.get(i, {}).get("name", {}).get("en") or "(absent de l'API)"
    lines = ["# Objets légendaires (généré)", "", f"- Objets légendaires : {len(legends)}", f"- Chaîne complète : {len(full)}",
             f"- Chaîne en partie connue : {len(partial)}", f"- Sans recette connue : {len(bare)}", f"- Objets lus : {len(records)}", "",
             "## Composants sans origine connue", ""]
    lines += [f"- {i} {name(i)} : {n} légendaire(s)" for i, n in sorted(missing.items(), key=lambda p: (-p[1], p[0]))]
    lines += ["", "## Légendaires sans recette connue", "", *(f"- {r['id']} {r['name']['en']} ({r['type']})" for r in bare)]
    return "\n".join(lines) + "\n"


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(prog="progression_builder.objects")
    parser.add_argument("--cache", type=Path, default=ROOT / "samples/builder")
    parser.add_argument("--out", type=Path, default=ROOT / "build/base")
    parser.add_argument("--max-age", type=int)
    parser.add_argument("--budget", type=int, default=150)
    parser.add_argument("--origins", type=Path, default=ROOT / "builder/config/origins.json", help="origines consignées à la main")
    parser.add_argument("--offline", action="store_true")
    args = parser.parse_args(argv)
    src = Sources(args.cache, args.max_age, args.offline, args.budget)
    try:
        records, _ = build(src, json.loads(args.origins.read_text()))
    except SourceError as error:
        print(f"échec après {src.downloads} requête(s) : {error}", file=sys.stderr)
        return 1
    args.out.mkdir(parents=True, exist_ok=True)
    (args.out / "objects.json").write_text(json.dumps(records, ensure_ascii=False, separators=(",", ":")) + "\n")
    text = report(records)
    (args.out / "OBJECTS.md").write_text(text)
    print(text.split("## ")[0].strip(), f"\n- Requêtes : {src.downloads}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
