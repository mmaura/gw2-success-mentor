"""Wiki : contenu des conteneurs, en quantités moyennes (D82).

Seul ce que la page chiffre est retenu ; le reste est ignoré, l'estimation est donc basse :
- objets garantis (`chance=guaranteed`) au premier niveau de liste, sauf sous condition (« if ») ;
- pièces du premier niveau (`{{coin|a}}` ou `{{coin|a}} - {{coin|b}}`), au milieu de la fourchette ;
- « N random drops » suivi d'une liste d'objets sans chance chiffrée : N tirages répartis également entre les entrées.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field

from .. import wikitext
from ..sources import Sources

WORDS = {"one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10}
# Le wiki refuse les requêtes sémantiques à trop de conditions.
BATCH = 15
DRAWS = re.compile(r"^(\d+|" + "|".join(WORDS) + r")\s+random\s+(?:drops?|items?)\b", re.I)


@dataclass
class Contents:
    """Pièces (cuivre) et objets (titre de page) attendus en moyenne à l'ouverture."""
    coins: float = 0
    items: dict[str, float] = field(default_factory=dict)

    def add(self, title: str, qty: float) -> None:
        self.items[title] = self.items.get(title, 0) + qty


def mean_qty(text: str) -> float | None:
    """« 3 » ; « 2-3 » (milieu) ; « 1, 50 » (moyenne) ; illisible : `None`."""
    number = r"\d{1,3}(?:,\d{3})*"
    text = text.strip()
    value = lambda x: float(x.replace(",", ""))  # noqa: E731
    if re.fullmatch(number, text):
        return value(text)
    if m := re.fullmatch(rf"({number})\s*[-–]\s*({number})", text):
        return (value(m[1]) + value(m[2])) / 2
    if re.fullmatch(rf"{number}(?:,\s+{number})+", text):
        values = [value(x) for x in re.split(r",\s+", text)]
        return sum(values) / len(values)
    return None


def entry(line: str) -> tuple[str, float, str] | None:
    """Objet d'une ligne : titre, quantité moyenne, chance (minuscules, vide si absente)."""
    found = wikitext.templates(line, "contains")
    if len(found) != 1 or not found[0][0]:
        return None
    positional, named = found[0]
    qty = mean_qty(named.get("qty", "1"))
    return None if qty is None else (positional[0], qty, named.get("chance", "").strip().lower())


def parse(text: str) -> Contents:
    out = Contents()
    lines = [x.rstrip() for x in wikitext.section(text, "Contents").splitlines()]
    for n, line in enumerate(lines):
        m = re.match(r"^([*#]+)\s*(.*)$", line)
        if not m or len(m[1]) != 1 or re.search(r"\bif\b", m[2], re.I):
            continue
        body = m[2]
        if found := entry(body):
            if found[2] == "guaranteed":
                out.add(found[0], found[1])
            continue
        coins = [int(x) for x in re.findall(r"\{\{\s*coin\s*\|\s*(\d+)\s*\}\}", body, re.I)]
        if coins and re.fullmatch(r"(?:\s*\{\{\s*coin\s*\|\s*\d+\s*\}\}\s*-?)+", body, re.I):
            out.coins += (min(coins) + max(coins)) / 2
            continue
        if draws := DRAWS.match(body):
            count = int(draws[1]) if draws[1].isdigit() else WORDS[draws[1].lower()]
            children = []
            for child in lines[n + 1:]:
                c = re.match(r"^([*#]+)\s*(.*)$", child)
                if not c or len(c[1]) < 2:
                    break
                children.append(entry(c[2]) if len(c[1]) == 2 else None)
            if children and all(x is not None and not x[2] for x in children):
                for title, qty, _ in children:  # type: ignore[misc]
                    out.add(title, count * qty / len(children))
    return out


class WikiContents:
    def __init__(self, src: Sources) -> None:
        self.src = src

    def of(self, ids: list[int]) -> dict[int, Contents]:
        """Contenu par identifiant de conteneur ; conteneur sans page ou sans rien de chiffré : absent."""
        titles: dict[int, str] = {}
        for start in range(0, len(ids), BATCH):
            batch = "||".join(map(str, ids[start:start + BATCH]))
            for title, props in self.src.wiki_ask(f"[[Has game id::{batch}]]", ["Has game id", "Has context"]).items():
                for i in props.get("Has game id", []) if "Item" in props.get("Has context", []) else []:
                    if i in ids:
                        titles.setdefault(i, title)
        texts = self.src.wiki(sorted(set(titles.values())))
        out = {i: parse(texts[t]) for i, t in titles.items() if t in texts}
        return {i: c for i, c in out.items() if c.coins or c.items}

    def ids(self, titles: list[str]) -> dict[str, list[int]]:
        """Identifiants d'objet de chaque page ; une page peut en porter plusieurs."""
        out: dict[str, list[int]] = {}
        for start in range(0, len(titles), BATCH):
            batch = "||".join(titles[start:start + BATCH])
            for title, props in self.src.wiki_ask(f"[[{batch}]]", ["Has game id", "Has context"]).items():
                if "Item" in props.get("Has context", []):
                    out[title] = sorted(props.get("Has game id", []))
        return out
