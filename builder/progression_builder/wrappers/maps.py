"""API : cartes, secteurs et waypoints."""
from __future__ import annotations

from ..sources import Sources


def waypoints_of(detail: dict | None) -> list[dict]:
    points = (detail or {}).get("points_of_interest", {}).values()
    return sorted((p for p in points if p["type"] == "waypoint"), key=lambda p: p["id"])


class Maps:
    def __init__(self, src: Sources) -> None:
        self.src = src
        self.by_id = src.api_ids("/v2/maps", src.api("/v2/maps"))
        # À nom égal, la carte d'identifiant le plus bas.
        self.public: dict[str, dict] = {}
        for m in sorted(self.by_id.values(), key=lambda m: -m["id"]):
            if m["type"] == "Public":
                self.public[m["name"]] = m

    def name(self, map_id: int, lang: str) -> str:
        return self.src.api(f"/v2/maps?ids={map_id}", lang)[0]["name"]

    def detail(self, map_id: int) -> dict | None:
        return self.src.map_detail(self.by_id[map_id])

    def containing(self, point: list[float], names: list[str]) -> list[str]:
        out = []
        for n in names:
            (x1, y1), (x2, y2) = self.public[n]["continent_rect"]
            if x1 <= point[0] <= x2 and y1 <= point[1] <= y2:
                out.append(n)
        return out
