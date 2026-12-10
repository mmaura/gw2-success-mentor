"""Wiki : table des horaires d'événements."""
from __future__ import annotations

from typing import Any

from ..sources import WIKI, Sources

URL = f"{WIKI}/index.php?title=Widget:Event_timer/data.json&action=raw"
PAGE = f"{WIKI}/wiki/Widget:Event_timer/data.json"


def cycle_of(sequences: dict[str, list[dict]], wanted: set[int]) -> dict[str, list[dict]]:
    """Règle cyclique (D32) : ouverture quand l'un des segments voulus est en cours."""
    def convert(parts: list[dict]) -> list[dict]:
        out: list[dict] = []
        for x in parts:
            if out and out[-1]["open"] == (x["r"] in wanted):
                out[-1]["minutes"] += x["d"]
            else:
                out.append({"open": x["r"] in wanted, "minutes": x["d"]})
        return out
    return {"lead": convert(sequences["partial"]), "pattern": convert(sequences["pattern"])}


class Timers:
    def __init__(self, src: Sources) -> None:
        self.entries: list[dict[str, Any]] = list(src.get(URL, 1.0)["events"].values())

    def find(self, name: str) -> tuple[dict[str, Any], set[int]] | None:
        """Horaire et segments désignés par un nom d'événement ou de page wiki."""
        for t in self.entries:
            hits = {int(k) for k, x in t["segments"].items() if name and name in (x.get("link"), x.get("name"))}
            if hits and t["sequences"]["pattern"]:
                return t, hits
        return None
