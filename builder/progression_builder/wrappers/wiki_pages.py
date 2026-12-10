"""Wiki : pages d'événements, de lieux, de personnages — par leur fiche (infobox)."""
from __future__ import annotations

from .. import wikitext
from ..sources import WIKI, Sources


def url(title: str) -> str:
    return f"{WIKI}/wiki/" + title.replace(" ", "_").replace("'", "%27")


class WikiPages:
    def __init__(self, src: Sources) -> None:
        self.src = src
        self.texts: dict[str, str] = {}

    def load(self, titles: list[str]) -> None:
        self.texts.update(self.src.wiki(titles))

    def text(self, title: str | None) -> str:
        return self.texts.get(title or "", "")

    def box(self, title: str | None, kind: str = r"[\w ]+") -> dict[str, str] | None:
        return wikitext.infobox(self.text(title), kind)
