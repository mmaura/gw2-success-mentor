"""Wiki : pages d'événements, de lieux, d'objets — par leur fiche (infobox)."""
from __future__ import annotations

import re
from typing import Any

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
        """Texte d'une page ; « Page#Section » n'en donne que la section."""
        page, _, anchor = (title or "").partition("#")
        text = self.texts.get(page, "")
        return wikitext.section(text, anchor) if anchor else text

    def box(self, title: str | None, kind: str = r"[\w ]+") -> dict[str, str] | None:
        return wikitext.infobox(self.text(title), kind)

    def card(self, title: str) -> dict[str, Any] | None:
        """Faits de la fiche : nature, lieu, coordonnées, accès."""
        text = self.text(title)
        m = re.search(r"\{\{([\w ]+?) infobox", text, re.I)
        if not m or (box := wikitext.infobox(text, re.escape(m[1]))) is None:
            return None
        out: dict[str, Any] = {"kind": m[1].strip().lower()}
        for key in ("type", "location", "within"):
            if value := wikitext.plain_text(box.get(key, "")):
                out[key] = value
        if point := wikitext.coordinates(box):
            out["coordinates"] = point
        if tokens := wikitext.requires(box):
            out["requires"] = tokens
        return out
