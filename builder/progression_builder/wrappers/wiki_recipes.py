"""Wiki : recettes de la forge mystique, demandées pour les seuls objets utiles (D58)."""
from __future__ import annotations

from typing import Any

from ..sources import Sources

FIELDS = ["Has output game id", "Has output quantity", "Has ingredient with id"]


def parse(subject: str, printouts: dict[str, list]) -> dict[str, Any]:
    """Recette ; un ingrédient sans identifiant (monnaie, objet absent) garde son nom seul."""
    ingredients = []
    for x in printouts["Has ingredient with id"]:
        value = {k.removeprefix("Has ingredient "): v["item"][0] for k, v in x.items() if v.get("item")}
        name = value.get("name")
        one = {"name": name["fulltext"] if isinstance(name, dict) else name, "count": value.get("quantity", 1)}
        if value.get("id"):
            one["id"] = int(value["id"])
        ingredients.append((value.get("index", 0), one))
    count = printouts["Has output quantity"]
    # Quantité multiple ou incertaine (« 1-3 ») : laissée inconnue.
    return {"page": subject.split("#")[0], "outputs": [int(i) for i in printouts["Has output game id"]],
            "count": count[0] if len(count) == 1 else None,
            "ingredients": [x for _, x in sorted(ingredients, key=lambda p: p[0])]}


class ForgeRecipes:
    def __init__(self, src: Sources) -> None:
        self.src = src
        self.by_output: dict[int, list[dict[str, Any]]] = {}
        self.asked: set[int] = set()

    def load(self, items: set[int]) -> None:
        condition = "[[Has context::Recipe]][[Has recipe source::Mystic forge]]"
        found = self.src.wiki_ask_each(condition, "Has output game id", sorted(items - self.asked), FIELDS)
        for i, results in found.items():
            if results:
                self.by_output[i] = [parse(k, v) for k, v in sorted(results.items())]
        self.asked |= items
