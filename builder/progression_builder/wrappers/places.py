"""API : waypoints et points d'intérêt, retrouvés par leur nom anglais."""
from __future__ import annotations

from ..sources import Sources
from .maps import Maps


class Places:
    def __init__(self, src: Sources) -> None:
        self._named: dict[tuple[str, str], set[int]] = {}
        self._ids: dict[int, str] = {}
        maps = Maps(src)
        found = {m["id"]: m for r in src.api("/v2/continents/1/floors/1")["regions"].values() for m in r["maps"].values()}
        for m in maps.public.values():  # cartes absentes de l'étage principal
            if m["id"] not in found and m.get("continent_id") == 1 and (detail := maps.detail(m["id"])):
                found[m["id"]] = detail
        for m in found.values():
            for p in m["points_of_interest"].values():
                kind = "waypoint" if p["type"] == "waypoint" else "point"
                self._ids[p["id"]] = p.get("name", "")
                if p.get("name"):
                    self._named.setdefault((kind, p["name"].lower()), set()).add(p["id"])

    def describe(self, kind: str, cited: str) -> dict[str, object]:
        """Lieu cité par son nom ou son identifiant."""
        if cited.isdigit() and int(cited) in self._ids:
            return {"name": self._ids[int(cited)], "id": int(cited)}
        i = self.find(kind, cited)
        return {"name": cited} | ({"id": i} if i is not None else {})

    def find(self, kind: str, name: str) -> int | None:
        """Identifiant, si le nom n'en désigne qu'un."""
        found = self._named.get((kind, name.strip().lower()), set())
        return next(iter(found)) if len(found) == 1 else None
