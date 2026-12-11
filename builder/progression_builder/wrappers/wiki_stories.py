"""Wiki : enchaînement des étapes d'histoire, par leur fiche (`prev`, `next`, `id` de l'API)."""
from __future__ import annotations

from .. import wikitext
from .wiki_pages import WikiPages


class WikiStories:
    """`wanted` : étape (ID API) vers titres de page possibles, du plus sûr au moins sûr."""

    def __init__(self, pages: WikiPages, wanted: dict[int, list[str]]) -> None:
        self.steps: dict[int, tuple[str, dict[str, str]]] = {}
        for rank in range(max(map(len, wanted.values()), default=0)):
            titles = {q: t[rank] for q, t in wanted.items() if q not in self.steps and rank < len(t)}
            pages.load(list(titles.values()))
            for q, title in titles.items():
                box = pages.box(title, "Story")
                if box and box.get("id") == str(q):  # écarte les homonymes
                    self.steps[q] = (title, box)

    def following(self) -> dict[int, int]:
        """Étape vers étape suivante, seulement si les deux fiches se désignent l'une l'autre."""
        by_title = {title: q for q, (title, _) in self.steps.items()}
        out: dict[int, int] = {}
        for q, (title, box) in self.steps.items():
            after = by_title.get(wikitext.plain_link(box.get("next", "")))
            if after is not None and wikitext.plain_link(self.steps[after][1].get("prev", "")) == title:
                out[q] = after
        return out
