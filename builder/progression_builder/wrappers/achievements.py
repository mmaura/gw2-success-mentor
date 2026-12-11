"""API : succès, catégories et groupes."""
from __future__ import annotations

from ..sources import Sources


class Achievements:
    def __init__(self, src: Sources) -> None:
        self.src = src
        # Listes relues chaque jour (D80) : nouveaux succès, programme des quotidiens.
        self.categories = {c["id"]: c for c in src.api("/v2/achievements/categories?ids=all", daily=True)}
        self.groups = src.api("/v2/achievements/groups?ids=all", daily=True)
        self.ids: list[int] = sorted(src.api("/v2/achievements", daily=True))
        self._texts: dict[str, dict[int, dict]] = {}

    def all(self, lang: str = "en") -> dict[int, dict]:
        if lang not in self._texts:
            self._texts[lang] = self.src.api_ids("/v2/achievements", self.ids, lang)
        return self._texts[lang]

    def listing(self, category: int) -> list[int]:
        return [a["id"] if isinstance(a, dict) else a for a in self.categories[category]["achievements"]]
