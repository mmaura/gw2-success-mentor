"""API : noms d'objets, d'apparences et de miniatures."""
from __future__ import annotations

from ..sources import Sources

PATHS = {"Item": "/v2/items", "Skin": "/v2/skins", "Minipet": "/v2/minis"}


class Names:
    """Les identifiants absents de l'API sont conservés dans `missing`."""

    def __init__(self, src: Sources, langs: tuple[str, ...], wanted: dict[str, set[int]]) -> None:
        self.names: dict[str, dict[str, dict[int, str]]] = {}
        self.missing: dict[str, list[int]] = {}
        for kind, ids in wanted.items():
            known = set(src.api(PATHS[kind]))
            self.missing[kind] = sorted(ids - known)
            self.names[kind] = {l: {i: x["name"] for i, x in src.api_ids(PATHS[kind], sorted(ids & known), l).items()} for l in langs}

    def get(self, kind: str, i: int) -> dict[str, str] | None:
        found = {l: t[i] for l, t in self.names.get(kind, {}).items() if t.get(i)}
        return found or None
