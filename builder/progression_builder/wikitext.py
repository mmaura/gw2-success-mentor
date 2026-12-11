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


def split_args(inner: str) -> list[str]:
    """Arguments d'un modèle : coupe sur « | » hors des liens et modèles imbriqués."""
    parts, depth, start, n = [], 0, 0, 0
    while n < len(inner):
        pair = inner[n:n + 2]
        if pair in ("{{", "[["):
            depth, n = depth + 1, n + 2
        elif pair in ("}}", "]]"):
            depth, n = depth - 1, n + 2
        else:
            if inner[n] == "|" and depth == 0:
                parts.append(inner[start:n])
                start = n + 1
            n += 1
    return [*parts, inner[start:]]


def templates(text: str, name: str) -> list[tuple[list[str], dict[str, str]]]:
    """Emplois d'un modèle : arguments positionnels et nommés."""
    out = []
    for m in re.finditer(r"\{\{\s*" + name + r"\s*(?=[|}])", text, re.I):
        depth, n = 1, m.end()
        while n < len(text) and depth:
            pair = text[n:n + 2]
            if pair in ("{{", "}}"):
                depth, n = depth + (1 if pair == "{{" else -1), n + 2
            else:
                n += 1
        positional, named = [], {}
        if depth:
            continue  # modèle jamais refermé
        for arg in split_args(text[m.end():n - 2])[1:]:
            key = re.match(r"\s*([\w ]+?)\s*=(?!=)", arg)
            if key:
                named[key[1].lower()] = arg[key.end():].strip()
            else:
                positional.append(arg.strip())
        out.append((positional, named))
    return out


def section(text: str, title: str) -> str:
    """Contenu d'une section, sous-sections comprises ; vide si elle n'existe pas."""
    for m in re.finditer(r"^(=+)\s*(.+?)\s*\1\s*$", text, re.M):
        if plain_text(m[2]).lower() == title.strip().lower():
            rest = text[m.end():]
            end = re.search(r"^={1," + str(len(m[1])) + r"}[^=]", rest, re.M)
            return rest[:end.start()] if end else rest
    return ""


def plain_text(text: str) -> str:
    """Texte sans balisage : liens et modèles réduits à leur libellé."""
    text = re.sub(r"<!--.*?-->|<ref.*?(?:</ref>|/>)", "", text, flags=re.S)
    text = re.sub(r"<br\s*/?>", " ", text)
    for _ in range(3):
        text = re.sub(r"\{\{[^{}|]*\|([^{}|]*)(?:\|[^{}]*)?\}\}", r"\1", text)
    text = re.sub(r"\{\{[^{}]*\}\}", "", text)
    text = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", text)
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>|'{2,}", "", text)).strip()
