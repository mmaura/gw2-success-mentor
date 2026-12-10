"""Lecture tolérante du wikitexte."""
from __future__ import annotations

import re

ROW = re.compile(r"\{\{Achievement table row(.*?)\n\}\}", re.S | re.I)
FIELD = re.compile(r"^\|\s*([\w ]+?)\s*=[ \t]*(.*?)(?=^\||\Z)", re.S | re.M)


def fields(block: str) -> dict[str, str]:
    return {k.strip(): v.strip() for k, v in FIELD.findall(block.strip())}


def achievement_rows(text: str) -> dict[int, dict[str, str]]:
    rows = (fields(b) for b in ROW.findall(text))
    return {int(r["id"]): r for r in rows if r.get("id", "").isdigit()}


def members(row: dict[str, str]) -> list[int]:
    """Succès enfants, dans l'ordre du wiki."""
    return [int(x) for x in dict.fromkeys(re.findall(r"#achievement(\d+)", row.get("objectives", "")))]


def infobox(text: str, kind: str) -> dict[str, str] | None:
    """Champs de la première infobox « <kind> infobox ». Les modèles imbriqués sur une ligne sont acceptés."""
    m = re.search(r"\{\{" + kind + r" infobox(.*?)\n\}\}", text, re.S | re.I)
    return fields(m[1]) if m else None


def coordinates(box: dict[str, str]) -> list[float] | None:
    m = re.match(r"\[\s*([\d.]+)\s*,\s*([\d.]+)", box.get("coordinates", ""))
    return [float(m[1]), float(m[2])] if m else None


def plain_link(text: str) -> str:
    """Titre visé par un lien wiki, ou texte nu ; commentaires et modèles retirés."""
    text = re.sub(r"<!--.*?-->|\{\{.*?\}\}", "", text, flags=re.S)
    return re.sub(r"\[\[([^|\]]+)(?:\|[^\]]*)?\]\]", r"\1", text).strip()


def requires(box: dict[str, str] | None) -> list[str]:
    return sorted({x.strip().lower() for x in re.split(r"[,;]", (box or {}).get("requires", "")) if x.strip()})
