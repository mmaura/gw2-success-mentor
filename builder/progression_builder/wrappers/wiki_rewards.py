"""Wiki : événements, pistes et coffres qui donnent un objet, demandés pour les seuls objets utiles (D58)."""
from __future__ import annotations

from typing import Any

from ..sources import Sources

REWARD = ["Rewards item", "Rewarded by", "Has rewarded item quantity", "Has rewarded item chance", "Has availability"]
CONTAINED = ["Contains item", "Contained in", "Has contained item quantity", "Has contained item chance", "Has availability"]


def parse(subject: str, values: dict[str, list], place: str, kind: str) -> dict[str, Any] | None:
    """Origine ; `None` si elle n'est plus disponible."""
    if any(a not in ("Current", "current") for a in values["Has availability"]):
        return None
    page = values[place][0]["fulltext"] if values[place] else subject.split("#")[0]
    out: dict[str, Any] = {"how": kind, "page": page}
    for field, name in (("quantity", "count"), ("chance", "chance")):
        found = [v for k, vs in values.items() if k.endswith(f"item {field}") for v in vs]
        if found:
            out[name] = found[0]
    return out


class Rewards:
    def __init__(self, src: Sources) -> None:
        self.src = src

    def load(self, pages: list[str]) -> dict[str, list[dict[str, Any]]]:
        out: dict[str, list[dict[str, Any]]] = {p: [] for p in pages}
        for field, fields, place, kind in (("Rewards item", REWARD, "Rewarded by", "REWARD"), ("Contains item", CONTAINED, "Contained in", "CONTAINER")):
            for page, results in self.src.wiki_ask_each("", field, [p for p in pages if not out[p]], fields).items():
                found = [o for k, v in sorted(results.items()) if (o := parse(k, v, place, kind))]
                out[page] += [o for n, o in enumerate(found) if o not in found[:n]]
        return out
