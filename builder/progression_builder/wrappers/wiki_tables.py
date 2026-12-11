"""Wiki : tableaux d'éléments des articles de succès (collections et objectifs).

Seuls des faits sont retenus : libellé, colonnes, lieux et pages cités. Les textes rédigés ne sont pas repris.
"""
from __future__ import annotations

import re
from typing import Any

from .. import wikitext

TABLES = ("collection table", "objectives table")
# Colonnes de prose ou d'image.
IGNORED = {"map", "notes", "hint", "icon", "image", "id", "width", "name", "page"}


def rows(text: str) -> list[dict[str, Any]]:
    out = []
    for table in TABLES:
        heads = wikitext.templates(text, table + " header")
        labels = {k: wikitext.plain_text(v) for k, v in (heads[0][1] if len(heads) == 1 else {}).items() if re.fullmatch(r"col\d+", k)}
        for positional, named in wikitext.templates(text, table + " row"):
            if not positional:
                continue
            # L'indice sert au rapprochement seulement : il n'est pas publié.
            hint = wikitext.plain_text(named.get("hint", ""))
            everything = " ".join([*positional, *named.values()])
            row: dict[str, Any] = {"label": wikitext.plain_text(positional[0])}
            columns = {labels.get(k, k): wikitext.plain_text(v) for k, v in named.items() if k not in IGNORED and re.fullmatch(r"col\d+", k)}
            if hint:
                row["hint"] = hint
            if columns := {k: v for k, v in columns.items() if v}:
                row["columns"] = columns
            for key, name in (("waypoints", "waypoint"), ("points", "(?:point of interest|poi)")):
                cited = [a[0] for a, _ in wikitext.templates(everything, name) if a and a[0]]
                if cited:
                    row[key] = list(dict.fromkeys(cited))
            links = [x.split("#")[0].strip() for x in re.findall(r"\[\[([^|\]:]+)", everything)]
            links += [a[0] for a, _ in wikitext.templates(everything, "event") if a]
            if links := list(dict.fromkeys(x for x in links if x)):
                row["links"] = links
            out.append(row)
    return out
