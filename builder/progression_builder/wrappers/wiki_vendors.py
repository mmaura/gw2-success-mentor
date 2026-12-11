"""Wiki : vendeurs d'un objet, coûts et limites d'achat, demandés pour les seuls objets utiles (D58)."""
from __future__ import annotations

from typing import Any

from ..sources import Sources

CAPS = {"Has daily purchase cap": "DAY", "Has weekly purchase cap": "WEEK", "Has seasonal purchase cap": "SEASON",
        "Has total purchase cap": "TOTAL", "Has character purchase cap": "CHARACTER"}
FIELDS = ["Has vendor", "Sells item", "Has item cost", "Has item quantity", "Located in", "Is historical", *CAPS]


def _first(values: list) -> Any:
    return values[0] if len(values) == 1 else None


def parse(printouts: dict[str, list]) -> dict[str, Any] | None:
    """Offre d'un vendeur ; `None` si elle n'existe plus."""
    if printouts["Is historical"] == ["t"] or not printouts["Has vendor"]:
        return None
    cost = []
    for x in printouts["Has item cost"]:
        value, currency = (x.get(k, {}).get("item", [None])[0] for k in ("Has item value", "Has item currency"))
        # Un coût non numérique (« variable ») reste inconnu.
        cost.append({"currency": currency, "count": int(value) if str(value).isdigit() else None})
    out = {"vendor": printouts["Has vendor"][0]["fulltext"], "cost": cost, "count": _first(printouts["Has item quantity"])}
    if places := [x["fulltext"] for x in printouts["Located in"]]:
        out["places"] = places
    if limits := {period: printouts[f][0] for f, period in CAPS.items() if printouts[f]}:
        out["limits"] = limits
    return out


class Vendors:
    def __init__(self, src: Sources) -> None:
        self.src = src
        self.offers: dict[str, list[dict[str, Any]]] = {}

    def load(self, pages: set[str]) -> None:
        for page, results in self.src.wiki_ask_each("", "Sells item", sorted(pages), FIELDS).items():
            offers = [o for _, v in sorted(results.items()) if (o := parse(v))]
            self.offers[page] = [o for n, o in enumerate(offers) if o not in offers[:n]]
