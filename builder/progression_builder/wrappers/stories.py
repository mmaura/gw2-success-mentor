"""API : saisons, histoires et étapes."""
from __future__ import annotations

import re

from ..sources import Sources


def plain(text: str) -> str:
    return re.sub(r"[^a-z0-9]", "", text.lower())


class Stories:
    def __init__(self, src: Sources, langs: tuple[str, ...]) -> None:
        self.quests = {l: {q["id"]: q for q in src.api("/v2/quests?ids=all", l)} for l in langs}
        self.stories = {l: {s["id"]: s for s in src.api("/v2/stories?ids=all", l)} for l in langs}
        self.seasons = {l: {s["id"]: s for s in src.api("/v2/stories/seasons?ids=all", l)} for l in langs}
        # Les histoires sont numérotées dans leur nom : « 3. A Crack in the Ice ».
        self.by_name = {re.sub(r"^\d+\. ", "", s["name"]): s["id"] for s in self.stories["en"].values()}
        # Plusieurs étapes portent parfois le même nom.
        self._quests_by_name: dict[str, list[int]] = {}
        for q in self.quests["en"].values():
            self._quests_by_name.setdefault(plain(q["name"]), []).append(q["id"])

    def quests_named(self, name: str) -> list[int]:
        return self._quests_by_name.get(plain(name), [])

    def season_of(self, quest: int) -> dict:
        return self.seasons["en"][self.stories["en"][self.quests["en"][quest]["story"]]["season"]]

    def title(self, story: int, lang: str) -> str:
        s = self.stories[lang][story]
        return f"{self.seasons[lang][s['season']]['name']} – {s['name']}"
