"""Wiki : lignes de succès, sur toutes les pages qui emploient leur modèle."""
from __future__ import annotations

import re

from .. import wikitext
from ..sources import Sources

TEMPLATE = "Template:Achievement table row"


class WikiAchievements:
    def __init__(self, src: Sources) -> None:
        self.pages: dict[int, list[str]] = {}
        self.rows: dict[int, dict[str, str]] = {}
        self.unreadable: dict[str, int] = {}
        titles = src.wiki_embedding(TEMPLATE)
        texts = src.wiki(titles)
        # Un succès repris sur plusieurs pages : les sous-pages d'archives passent après.
        for title in sorted(titles, key=lambda t: ("/" in t, t)):
            text = texts.get(title, "")
            found = wikitext.achievement_rows(text)
            if lost := len(re.findall(r"\{\{Achievement table row", text, re.I)) - len(found):
                self.unreadable[title] = lost
            for i, row in found.items():
                self.pages.setdefault(i, []).append(title)
                self.rows.setdefault(i, row)

    def objectives(self, i: int, by_name: dict[str, list[int]], known: set[int]) -> dict[str, list]:
        """Champ « objectives » : sous-succès d'un méta (`members`) ou choses à faire (`steps`).

        Un ID de lien absent de l'API est remplacé par le succès que le lien nomme, s'il est unique (`repaired`).
        """
        out: dict[str, list] = {"members": [], "steps": [], "repaired": [], "unresolved": []}
        for target, label in re.findall(r"\[\[([^|\]]+)(?:\|([^\]]*))?\]\]", self.rows.get(i, {}).get("objectives", "")):
            page, _, anchor = target.partition("#")
            name = re.sub(r" \(achievement\)$", "", anchor or page).strip()
            if not anchor and name == page.strip():
                out["steps"].append(target.strip())
                continue
            m = re.fullmatch(r"achievement(\d+)", anchor)
            if m and int(m[1]) in known:
                out["members"].append(int(m[1]))
                continue
            named = by_name.get((label or "").strip(), []) or by_name.get(name, [])
            if len(named) == 1:
                out["members"].append(named[0])
                if m:
                    out["repaired"].append([int(m[1]), named[0]])
            elif m or anchor == "achievement":
                out["unresolved"].append(target)
            else:
                out["steps"].append(target)
        return {k: list(dict.fromkeys(v)) if k in ("members", "steps") else v for k, v in out.items() if v}
