"""Noms officiels des événements et suites auxquelles ils appartiennent.

Le wiki donne l'identifiant, l'événement précédent et le méta-événement ; l'API v1, le nom exact dans chaque langue.
Sans nom dans l'API : lien du wiki vers sa version française, sinon nom anglais, signalé comme tel.
"""
from __future__ import annotations

import re

from . import wikitext
from .sources import Sources
from .wrappers.wiki_pages import WikiPages

GUID = re.compile(r"[0-9A-F]{8}(?:-[0-9A-F]{4}){3}-[0-9A-F]{12}")
FRENCH = re.compile(r"\[\[fr:([^\]]+)\]\]")
ENGLISH_ONLY = {"fr": " (nom anglais)", "en": ""}
DEPTH = 6


def bare(title: str) -> str:
    """Sans la précision entre parenthèses que le wiki ajoute pour distinguer ses pages."""
    return re.sub(r" \([^()]*\)$", "", title)


class Events:
    def __init__(self, src: Sources, langs: tuple[str, ...]) -> None:
        self.langs, self.pages = langs, WikiPages(src)
        self.names = {l: {i: x["name"].strip() for i, x in src.api("/v1/event_details.json", l)["events"].items()} for l in {*langs, "en"}}
        self.by_name: dict[str, set[str]] = {}
        for i, name in self.names["en"].items():
            self.by_name.setdefault(name.rstrip("."), set()).add(i)

    def _box(self, title: str) -> dict[str, str]:
        return self.pages.box(title, "Event") or {}

    def name(self, title: str, lang: str) -> str:
        text = self.pages.text(title)
        ids = [i for i in GUID.findall(self._box(title).get("id", "")) if i in self.names[lang]]
        ids = ids or sorted(self.by_name.get(bare(title).rstrip("."), ()))
        names = {self.names[lang][i] for i in ids if self.names[lang].get(i)}
        if len(names) == 1:
            return names.pop()
        if lang == "fr" and (m := FRENCH.search(text)):
            return bare(m[1].strip())
        return bare(title) + ("" if lang == "en" else ENGLISH_ONLY.get(lang, ""))

    def previous(self, title: str) -> list[str]:
        return [x for x in (wikitext.plain_link(x) for x in self._box(title).get("previous", "").split(";")) if x]

    def meta(self, title: str) -> str | None:
        found = wikitext.plain_link(self._box(title).get("meta event", ""))
        return found if found and found != title else None

    def chain(self, title: str) -> list[list[str]]:
        """Événements précédents, du plus ancien au plus récent ; plusieurs à la fois s'ils se déroulent en parallèle."""
        out: list[list[str]] = []
        seen, now = {title}, [title]
        while len(now) == 1 and len(out) < DEPTH:
            before = [x for x in self.previous(now[0]) if x not in seen]
            if not before:
                break
            self.pages.load(before)
            out.insert(0, before)
            seen.update(before)
            now = before
        return out

    def texts(self, key: str, title: str) -> dict[str, dict[str, str]]:
        """Textes de l'événement par langue : nom, événements précédents (`before.<n>`), méta-événement (`meta`)."""
        self.pages.load([title])
        chain, meta = self.chain(title), self.meta(title)
        if meta:
            self.pages.load([meta])
        out = {}
        for l in self.langs:
            # Des événements parallèles peuvent porter le même nom.
            steps = [" / ".join(dict.fromkeys(self.name(x, l) for x in step)) for step in chain]
            out[l] = {f"events.{key}.title": self.name(title, l), **{f"events.{key}.before.{n}": s for n, s in enumerate(steps)}}
            if meta and (name := self.name(meta, l)) != out[l][f"events.{key}.title"]:
                out[l][f"events.{key}.meta"] = name
        return out
