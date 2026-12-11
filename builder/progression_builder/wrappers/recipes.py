"""API : recettes d'artisanat et armurerie légendaire. La forge mystique n'y figure pas."""
from __future__ import annotations

from typing import Any

from ..sources import Sources


def simplify(recipe: dict[str, Any]) -> dict[str, Any]:
    out = {"id": recipe["id"], "disciplines": recipe["disciplines"], "rating": recipe["min_rating"],
           "output": {"item": recipe["output_item_id"], "count": recipe["output_item_count"]},
           "ingredients": [{"type": x["type"], "id": x["id"], "count": x["count"]} for x in recipe["ingredients"]]}
    if "LearnedFromItem" in recipe["flags"]:
        out["sheet"] = True  # apprise par un objet-recette
    return out


class Recipes:
    def __init__(self, src: Sources) -> None:
        found = src.api_ids("/v2/recipes", src.api("/v2/recipes"))
        self.by_output: dict[int, list[dict[str, Any]]] = {}
        for i in sorted(found):
            r = simplify(found[i])
            self.by_output.setdefault(r["output"]["item"], []).append(r)
        # Objet légendaire vers nombre d'exemplaires que l'armurerie accepte.
        self.legendary: dict[int, int] = {x["id"]: x["max_count"] for x in src.api("/v2/legendaryarmory?ids=all")}
