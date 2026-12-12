"""Wiki : échelles des fractales (`Template:Fractal info`) et liens du wiki français vers l'anglais (D96)."""
from __future__ import annotations

import urllib.parse
from typing import Any

from ..sources import WIKI_FR, Sources

TEMPLATE = "Template:Fractal info"


def template(src: Sources) -> str:
    """Wikitexte du modèle ; absent : erreur."""
    text = src.wiki([TEMPLATE]).get(TEMPLATE)
    if text is None:
        raise ValueError(f"page du wiki absente : {TEMPLATE}")
    return text


def french_links(src: Sources, page: str) -> dict[str, str]:
    """Pages du wiki français liées depuis `page`, vers leur titre anglais : titre anglais → titre français."""
    query = urllib.parse.urlencode({"action": "query", "format": "json", "formatversion": 2, "redirects": 1, "titles": page,
                                    "generator": "links", "gplnamespace": 0, "gpllimit": "max", "prop": "langlinks",
                                    "lllang": "en", "lllimit": "max"})
    data: dict[str, Any] = src.get(f"{WIKI_FR}/api.php?{query}") or {}
    return {p["langlinks"][0]["title"]: p["title"] for p in data.get("query", {}).get("pages", []) if p.get("langlinks")}
