"""Génération d'un pack : structure depuis l'API, recoupée avec le wiki (D35), actions par modèles.

Ce qui n'est pas établi par une source est listé dans « review », jamais deviné (I4).
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any

from . import wikitext
from .sources import Sources

LANGS = ("fr", "en")
TOKENS = {"path of fire": "pof", "heart of thorns": "hot", "end of dragons": "eod"}
EPISODE = re.compile(r"available via \[\[Living World Season \d\]\] episode (\[\[.+?\]\](?: or \[\[.+?\]\])*)")
EXPANSIONS = {"hot": "Heart of Thorns", "pof": "Path of Fire", "eod": "End of Dragons"}
STORY = re.compile(r"Complete (?:the )?(?:story )?mission (.+?) in Living World")
UNLIMITED = {"limit": "UNLIMITED", "confidence": "PROBABLE"}  # D42

# Modèles : (type d'action, motif sur le nom anglais, points que le modèle ne peut pas établir).
TEMPLATES: list[tuple[str, re.Pattern[str], tuple[str, ...]]] = [
    ("GATHER", re.compile(r"^(Ore Miner|Woodland Management|Crop Harvester): "), ()),
    ("EVENT", re.compile(r"^Local Response: "), ()),
    ("COLLECT", re.compile(r"^Treasure Hunter: "), ("emplacements",)),
    ("HEART", re.compile(r"^Renowned Hero: "), ()),
    ("BOUNTY", re.compile(r"^Bounty Hunter: "), ()),
    ("ADVENTURE", re.compile(r"^(Adventurous Spirit|Course Favorite): "), ("lieu précis",)),
    ("MISSION", re.compile(r"^Second Response: "), ("point d'entrée",)),
    ("STRIKE", re.compile(r"^\(Bonus\) Strike Back: "), ("point d'entrée",)),
    ("EVENT", re.compile(r"Revenge\b"), ("horaire ou déclenchement",)),
]


@dataclass
class Output:
    files: dict[str, dict[str, Any]] = field(default_factory=dict)
    texts: dict[str, dict[str, str]] = field(default_factory=lambda: {l: {} for l in LANGS})
    review: dict[str, list[str]] = field(default_factory=dict)
    errors: list[str] = field(default_factory=list)

    def note(self, key: str, *reasons: str) -> None:
        known = self.review.setdefault(key, [])
        known += [r for r in reasons if r not in known]


def fill_count(text: str, count: int) -> str:
    """L'API retire le nombre du texte et laisse deux espaces à sa place."""
    return re.sub(r"(?<=\S)[ \xa0]{2}(?=\S)", f" {count} ", text, count=1)


def classify(name: str) -> tuple[str, tuple[str, ...]]:
    for kind, pattern, gaps in TEMPLATES:
        if pattern.search(name):
            return kind, gaps
    return "OTHER", ("type d'activité", "lieu précis")


def nearest(point: list[float], waypoints: list[dict]) -> int | None:
    """Waypoint le plus proche à vol d'oiseau (indicatif : ni relief, ni passages)."""
    if not waypoints:
        return None
    return min(waypoints, key=lambda w: ((w["coord"][0] - point[0]) ** 2 + (w["coord"][1] - point[1]) ** 2, w["id"]))["id"]


def plain(text: str) -> str:
    return re.sub(r"[^a-z0-9]", "", text.lower())


def slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower().replace("'", "")).strip("-")


def waypoints_of(detail: dict) -> list[dict]:
    return sorted((p for p in detail["points_of_interest"].values() if p["type"] == "waypoint"), key=lambda p: p["id"])


class Generator:
    def __init__(self, src: Sources, config: dict, manual: dict[str, dict]) -> None:
        self.src, self.config, self.manual, self.out = src, config, manual, Output()
        self.covered = {c["objective"] for a in manual["actions"].values() for c in a["contributes"]}
        self.quests = {l: {q["id"]: q for q in src.api("/v2/quests?ids=all", l)} for l in LANGS}
        self.stories = {l: {s["id"]: s for s in src.api("/v2/stories?ids=all", l)} for l in LANGS}
        # Plusieurs étapes portent parfois le même nom : elles sont alors ambiguës.
        self.by_quest: dict[str, list[int]] = {}
        for q in self.quests["en"].values():
            self.by_quest.setdefault(plain(q["name"]), []).append(q["id"])
        self.living = {x["id"] for x in src.api("/v2/stories/seasons?ids=all") if x["name"].startswith(("Living World", "The Icebrood"))}
        ids = src.api("/v2/maps")
        self.maps: dict[str, dict] = {}
        self.all_maps = src.api_ids("/v2/maps", ids)
        for m in sorted(self.all_maps.values(), key=lambda m: -m["id"]):
            if m["type"] == "Public":
                self.maps[m["name"]] = m

    def run(self) -> Output:
        categories = {c["id"]: c for c in self.src.api("/v2/achievements/categories?ids=all")}
        chosen = [categories[i] for i in self.config["categories"]]
        listing = {c["id"]: [a["id"] if isinstance(a, dict) else a for a in c["achievements"]] for c in chosen}
        every = [i for ids in listing.values() for i in ids]
        self.ach = {l: self.src.api_ids("/v2/achievements", every, l) for l in LANGS}
        self.pages = self.src.wiki([c["name"] for c in chosen])
        self.rows = {c["id"]: wikitext.achievement_rows(self.pages.get(c["name"], "")) for c in chosen}
        for rows in self.rows.values():
            for i, r in rows.items():
                r["page"] = self.config["pages"].get(str(i), r.get("page", ""))
        wanted = [self._page(r) for rows in self.rows.values() for r in rows.values()]
        names = {self._zone(a) for a in self.ach["en"].values()}
        self.zone_names = sorted(n for n in names if n)
        self.pages.update(self.src.wiki([p for p in wanted if p] + self.zone_names))
        self._index_places()
        self.in_pack = {f"ach-{i}" for i in every} | set(self.manual["objectives"])
        for c in chosen:
            self._category(c, listing[c["id"]])
        return self.out

    def _page(self, row: dict[str, str]) -> str | None:
        page = row.get("page", "")
        return page if page and "#" not in page else None

    def _zone(self, a: dict) -> str | None:
        """Carte publique nommée par le succès : après « : » dans son nom, sinon dans sa condition."""
        alias = self.config["zoneAliases"]
        if ": " in a["name"]:
            zone = re.sub(r" \d$", "", a["name"].split(": ", 1)[1])
            zone = alias.get(zone, zone)
            if zone in self.maps:
                return zone
        found = [n for n in self.maps if len(n) > 5 and n in a["requirement"]]
        found += [z for k, z in alias.items() if k in a["requirement"] and z in self.maps]
        return max(sorted(set(found)), key=len) if found else None

    def _index_places(self) -> None:
        """Nom de zone ou de secteur vers carte, pour les cartes du pack ; un nom partagé est écarté."""
        owners: dict[str, set[str]] = {}
        for zone in self.zone_names:
            owners.setdefault(zone, set()).add(zone)
            for s in (self.src.map_detail(self.maps[zone]) or {}).get("sectors", {}).values():
                owners.setdefault(s.get("name", ""), set()).add(zone)
        self.places = {n: z.pop() for n, z in owners.items() if n and len(z) == 1}
        stories = {re.sub(r"^\d+\. ", "", s["name"]): s["id"] for s in self.stories["en"].values()}
        self.zone_episodes: dict[str, list[int]] = {}
        for zone in self.zone_names:
            if m := EPISODE.search(self.pages.get(zone, "")):
                names = re.findall(r"\[\[(.+?)\]\]", m[1])
                if all(n in stories for n in names):
                    self.zone_episodes[zone] = [stories[n] for n in names]

    def _page_box(self, row: dict[str, str]) -> dict[str, str]:
        return wikitext.infobox(self.pages.get(self._page(row) or "", ""), r"[\w ]+") or {}

    def _zone_of(self, a: dict, row: dict[str, str]) -> str | None:
        """Carte nommée par le succès, sinon celle de sa page wiki."""
        if zone := self._zone(a):
            return zone
        box = self._page_box(row)
        for name in (box.get("location", ""), box.get("within", "")):
            if name in self.places:
                return self.places[name]
        if coord := wikitext.coordinates(box):
            inside = []
            for zone in self.zone_names:
                (x1, y1), (x2, y2) = self.maps[zone]["continent_rect"]
                if x1 <= coord[0] <= x2 and y1 <= coord[1] <= y2:
                    inside.append(zone)
            if len(inside) == 1:
                return inside[0]
        return None

    def _category(self, category: dict, ids: list[int]) -> None:
        title, rows = category["name"], self.rows[category["id"]]
        metas = [i for i in ids if "CategoryDisplay" in self.ach["en"][i]["flags"]]
        if len(metas) != 1:
            self.out.errors.append(f"{title} : {len(metas)} métas au lieu d'un")
            return
        meta = metas[0]
        kids = wikitext.members(rows.get(meta, {}))
        if set(kids) != set(ids) - {meta}:
            self.out.errors.append(f"{title} : composition différente entre API et wiki")
            return
        for i in ids:
            if i not in rows:
                self.out.errors.append(f"{title} : succès {i} absent du wiki")
            elif rows[i].get("name") != self.ach["en"][i]["name"]:
                self.out.errors.append(f"{title} : nom de {i} différent ({rows[i].get('name')} / {self.ach['en'][i]['name']})")
        self.source = f"wiki-return-{category['id']}"
        self.doc: dict[str, dict] = {
            "sources": {self.source: {"type": "DOCUMENTATION", "url": "https://wiki.guildwars2.com/wiki/" + title.replace(" ", "_").replace("'", "%27"),
                                      "checked": self.config["checked"]}},
            "unlocks": {}, "locations": {}, "events": {}, "objectives": {}, "actions": {}}
        box = wikitext.infobox(self.pages[title], "Achievement category")
        self.access = wikitext.requires(box)
        quests = {i: self._quest(i, rows.get(i, {})) for i in kids}
        self.episodes = sorted({self.quests["en"][q]["story"] for q in quests.values() if q})
        for i in [meta, *kids]:
            key = f"ach-{i}"
            if key not in self.manual["objectives"]:
                a = self.ach["en"][i]
                o = {"api": i, "name": a["name"], "scope": "ACCOUNT", "tiers": [t["count"] for t in a["tiers"]], "validation": "api-counter"}
                if i == meta:
                    o |= {"members": [f"ach-{k}" for k in kids], "completion": "EQUIVALENT"}
                self.doc["objectives"][key] = o
        for i in kids:
            if f"ach-{i}" not in self.covered:
                self._action(i, rows.get(i, {}), quests[i])
        if self.doc["objectives"] or self.doc["actions"]:
            self.out.files[f"{slug(title)}.json"] = {k: v for k, v in self.doc.items() if v}

    def _quest(self, i: int, row: dict[str, str]) -> int | None:
        m = STORY.search(self.ach["en"][i]["requirement"])
        if not m:
            return None
        for name in (m[1], re.sub(r" \(.+\)$", "", row.get("page", ""))):
            found = self.by_quest.get(plain(name), [])
            # Homonymes : seules les saisons du Monde vivant sont concernées ici.
            found = [q for q in found if self.stories["en"][self.quests["en"][q]["story"]]["season"] in self.living]
            if len(found) == 1:
                return found[0]
        return 0  # étape d'histoire non identifiée

    def _unlock(self, key: str, scope: str, verify: str, titles: dict[str, str]) -> str:
        if key not in self.manual["unlocks"]:
            self.doc["unlocks"].setdefault(key, {"scope": scope, "verify": verify})
            for l in LANGS:
                self.out.texts[l][f"unlocks.{key}.title"] = titles[l]
        return f"unlock:{key}"

    def _episode(self, story: int) -> str:
        key = self.config["episodes"].get(str(story), f"story-{story}")
        return self._unlock(key, "ACCOUNT", "MANUAL", {l: self._story_title(story, l) for l in LANGS})

    def _story_title(self, story: int, lang: str) -> str:
        s = self.stories[lang][story]
        seasons = {x["id"]: x["name"] for x in self.src.api("/v2/stories/seasons?ids=all", lang)}
        return f"{seasons[s['season']]} – {s['name']}"

    def _access(self, tokens: list[str], stories: list[int], zone: str | None, key: str) -> list[Any]:
        """Conditions d'accès. Un épisode inconnu devient un accès à confirmer par le joueur."""
        out: list[Any] = []
        seasonal = False
        for t in sorted({TOKENS.get(t, t.replace("living world season ", "lws")) for t in tokens}):
            if t in EXPANSIONS:
                out.append(self._unlock(t, "ACCOUNT", "MANUAL", dict.fromkeys(LANGS, EXPANSIONS[t])))
            elif re.fullmatch(r"lws\d", t):
                seasonal = True
            else:
                self.out.note(key, f"accès ({t})")
        if stories:
            parts = [self._episode(x) for x in stories]
            out.append(parts[0] if len(parts) == 1 else {"any": parts})
        elif seasonal and zone:
            info = self.maps[zone]
            names = {l: self.src.api(f"/v2/maps?ids={info['id']}", l)[0]["name"] for l in LANGS}
            out.append(self._unlock(f"access-{info['id']}", "CHARACTER", "MANUAL", {"fr": f"Accès à la carte {names['fr']}", "en": f"Access to the {names['en']} map"}))
        elif seasonal:
            out.append(self._unknown_access(key))
        return out

    def _unknown_access(self, key: str) -> str:
        """Sans cette condition, l'action paraîtrait disponible à tort."""
        self.out.note(key, "épisode d'accès")
        i = int(key[4:])
        return self._unlock(f"access-{key}", "ACCOUNT", "MANUAL", {"fr": f"Accès au contenu de « {self.ach['fr'][i]['name']} »",
                                                                   "en": f"Access to the content of “{self.ach['en'][i]['name']}”"})

    def _map_location(self, zone: str) -> tuple[str, list[dict]] | None:
        info = self.maps[zone]
        detail = self.src.map_detail(info)
        if detail is None:
            return None
        points = waypoints_of(detail)
        key = f"map-{info['id']}"
        self.doc["locations"].setdefault(key, {"kind": "ZONE", "map": info["id"], "waypoints": [w["id"] for w in points], "sources": ["api-maps"]})
        self.doc["sources"]["api-maps"] = {"type": "API", "url": "https://api.guildwars2.com/v2/continents", "checked": self.config["checked"]}
        return key, points

    def _action(self, i: int, row: dict[str, str], quest: int | None) -> None:
        a, key = self.ach["en"][i], f"ach-{i}"
        zone = self._zone_of(a, row)
        count = a["tiers"][-1]["count"]
        kind, gaps = ("STORY", ()) if quest is not None else classify(a["name"])
        action: dict[str, Any] = {"type": kind, "scope": "CHARACTER", "repeat": UNLIMITED}
        if quest:
            conditions = self._access(self.access, [self.quests["en"][quest]["story"]], None, key)
            conditions.append(self._unlock(f"quest-{quest}", "CHARACTER", "MANUAL", {
                "fr": f"Étape « {self.quests['fr'][quest]['name']} » accessible",
                "en": f"“{self.quests['en'][quest]['name']}” step available"}))
        else:
            if quest == 0:
                gaps += ("étape d'histoire non identifiée",)
            box = wikitext.infobox(self.pages.get(zone or "", ""), "Location")
            page = wikitext.requires(self._page_box(row))
            zone_tokens = wikitext.requires(box)
            if any(t.startswith("lws") and t not in zone_tokens for t in page) and box:
                # Contenu d'un épisode situé sur une carte d'un autre : l'accès à la carte ne suffit pas.
                conditions = self._access(page, self.episodes if len(self.episodes) == 1 else [], None, key)
            else:
                tokens = [*zone_tokens, *page] or ([] if box else self.access)
                conditions = self._access(tokens, self.zone_episodes.get(zone or "", []), zone, key)
            if not conditions and self.access:
                conditions = [self._unknown_access(key)]
        conditions += [f"objective:ach-{p}" for p in a.get("prerequisites", []) if f"ach-{p}" in self.in_pack]
        self.out.errors += [f"{key} : prérequis {p} hors du pack" for p in a.get("prerequisites", []) if f"ach-{p}" not in self.in_pack]
        action["conditions"] = {"all": conditions}
        bits = a.get("bits", [])
        base = {"objective": key, "amount": 1}
        if bits:
            gaps += ("éléments à distinguer",)
            action["contributes"] = [{**base, "element": {"index": n, **{k: b[v] for k, v in (("item", "id"), ("text", "text")) if v in b}}} for n, b in enumerate(bits)]
        else:
            action["contributes"] = [base]
        action["sources"] = ["api-achievements", self.source]
        if quest is None:
            place = self._place(key, zone, row)
            if place:
                action["location"] = place
                if place.startswith("point-"):
                    gaps = tuple(g for g in gaps if g != "lieu précis")
            else:
                gaps += ("carte",)
        self.out.note(key, *gaps) if gaps else None
        name = f"gen-{i}"
        self.doc["actions"][name] = action
        for l in LANGS:
            self.out.texts[l][f"actions.{name}.title"] = fill_count(self.ach[l][i]["requirement"], count)

    def _place(self, key: str, zone: str | None, row: dict[str, str]) -> str | None:
        if zone is None:
            return None
        located = self._map_location(zone)
        if located is None:
            return None
        map_key, points = located
        page = self._page(row)
        coord = wikitext.coordinates(self._page_box(row))
        if coord is None:
            return map_key
        info = self.maps[zone]
        (x1, y1), (x2, y2) = info["continent_rect"]
        if not (x1 <= coord[0] <= x2 and y1 <= coord[1] <= y2):
            self.out.note(key, "coordonnées du wiki hors de la carte")
            return map_key
        point = f"point-{key[4:]}"
        near = nearest(coord, points)
        source = f"wiki-page-{key[4:]}"
        self.doc["sources"][source] = {"type": "DOCUMENTATION", "url": "https://wiki.guildwars2.com/wiki/" + page.replace(" ", "_").replace("'", "%27"), "checked": self.config["checked"]}
        self.doc["locations"][point] = {"kind": "POINT", "map": info["id"], "coord": coord, "waypoints": [near] if near else [],
                                        "confidence": "PROBABLE", "sources": [source]}
        if map_key in self.doc["locations"] and not any(a.get("location") == map_key for a in self.doc["actions"].values()):
            del self.doc["locations"][map_key]
        return point
