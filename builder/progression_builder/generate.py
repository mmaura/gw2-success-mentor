"""Règles du pack « Return » : structure depuis l'API, recoupée avec le wiki (D35), actions par modèles.

Ce qui n'est pas établi par une source est listé dans « review », jamais deviné (I4).
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any

from . import wikitext
from .sources import API, Sources
from .wrappers import timers, wiki_pages
from .wrappers.achievements import Achievements
from .wrappers.maps import Maps, waypoints_of
from .wrappers.stories import Stories
from .wrappers.timers import Timers, cycle_of
from .wrappers.wiki_achievements import WikiAchievements
from .wrappers.wiki_pages import WikiPages
from .wrappers.wiki_stories import WikiStories

SCHEDULE = "horaire ou déclenchement"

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
    ("EVENT", re.compile(r"Revenge\b"), (SCHEDULE,)),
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


def by_distance(point: list[float], waypoints: list[dict]) -> list[int]:
    """Waypoints, du plus proche au plus lointain à vol d'oiseau (indicatif : ni relief, ni passages)."""
    return [w["id"] for w in sorted(waypoints, key=lambda w: ((w["coord"][0] - point[0]) ** 2 + (w["coord"][1] - point[1]) ** 2, w["id"]))]


def slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower().replace("'", "")).strip("-")


class Generator:
    def __init__(self, src: Sources, config: dict, manual: dict[str, dict]) -> None:
        self.src, self.config, self.manual, self.out = src, config, manual, Output()
        self.covered = {c["objective"] for a in manual["actions"].values() for c in a["contributes"]}
        self.stories, self.maps, self.timers = Stories(src, LANGS), Maps(src), Timers(src)
        self.pages, self.achievements, self.wiki = WikiPages(src), Achievements(src), WikiAchievements(src)

    def run(self) -> Output:
        chosen = [self.achievements.categories[i] for i in self.config["categories"]]
        listing = {c["id"]: self.achievements.listing(c["id"]) for c in chosen}
        every = [i for ids in listing.values() for i in ids]
        self.ach = {l: {i: self.achievements.all(l)[i] for i in every} for l in LANGS}
        self.rows = {i: dict(self.wiki.rows[i]) for i in every if i in self.wiki.rows}
        for i, page in self.config["pages"].items():
            self.rows[int(i)]["page"] = page
        self.zone_names = sorted({z for a in self.ach["en"].values() if (z := self._zone(a))})
        self.pages.load([c["name"] for c in chosen])
        self.pages.load([p for r in self.rows.values() if (p := self._page(r))] + self.zone_names)
        self._index_places()
        self._index_steps()
        self.in_pack = {f"ach-{i}" for i in every} | set(self.manual["objectives"])
        for c in chosen:
            self._category(c, listing[c["id"]])
        self._date_sources()
        return self.out

    def _date_sources(self) -> None:
        """Les sources de l'API regroupent plusieurs requêtes : la plus ancienne fait foi."""
        for doc in self.out.files.values():
            for s in doc["sources"].values():
                if s["type"] == "API":
                    s["checked"] = self.src.oldest(s["url"])

    def _page(self, row: dict[str, str]) -> str | None:
        page = row.get("page", "")
        return page if page and "#" not in page else None

    def _zone(self, a: dict) -> str | None:
        """Carte publique nommée par le succès : après « : » dans son nom, sinon dans sa condition."""
        alias = self.config["zoneAliases"]
        if ": " in a["name"]:
            zone = re.sub(r" \d$", "", a["name"].split(": ", 1)[1])
            zone = alias.get(zone, zone)
            if zone in self.maps.public:
                return zone
        found = [n for n in self.maps.public if len(n) > 5 and n in a["requirement"]]
        found += [z for k, z in alias.items() if k in a["requirement"] and z in self.maps.public]
        return max(sorted(set(found)), key=len) if found else None

    def _index_places(self) -> None:
        """Nom de zone ou de secteur vers carte, pour les cartes du pack ; un nom partagé est écarté."""
        owners: dict[str, set[str]] = {}
        for zone in self.zone_names:
            owners.setdefault(zone, set()).add(zone)
            for s in (self.maps.detail(self.maps.public[zone]["id"]) or {}).get("sectors", {}).values():
                owners.setdefault(s.get("name", ""), set()).add(zone)
        self.episode_names = {n.lower(): i for n, i in self.stories.by_name.items()}
        self.places = {n: z.pop() for n, z in owners.items() if n and len(z) == 1}
        stories = self.stories.by_name
        self.zone_episodes: dict[str, list[int]] = {}
        for zone in self.zone_names:
            if m := EPISODE.search(self.pages.text(zone)):
                names = re.findall(r"\[\[(.+?)\]\]", m[1])
                if all(n in stories for n in names):
                    self.zone_episodes[zone] = [stories[n] for n in names]

    def _index_steps(self) -> None:
        """Étapes du pack et leur suivante ; un passage d'une saison à l'autre n'est pas retenu."""
        wanted: dict[int, list[str]] = {int(q): [] for q in self.config["steps"]}
        for i in self.ach["en"]:
            row = self.rows.get(i, {})
            if quest := self._quest(i, row):
                wanted.setdefault(quest, []).extend([p] if (p := self._page(row)) else [])
        for quest, titles in wanted.items():
            name = self.stories.quests["en"][quest]["name"]
            titles += [t for t in (name, f"{name} (story)", f"{name} ({self.stories.season_of(quest)['name']})") if t not in titles]
        self.steps = WikiStories(self.pages, wanted)
        self.next_step = {q: n for q, n in self.steps.following().items()
                          if self.stories.season_of(q)["id"] == self.stories.season_of(n)["id"]}

    def _step_key(self, quest: int) -> str:
        return self.config["steps"].get(str(quest), f"quest-{quest}")

    def _unlocks(self, quest: int) -> list[dict[str, Any]]:
        """Accès ouverts en terminant une étape d'histoire."""
        keys = [self._step_key(self.next_step[quest])] if quest in self.next_step else []
        keys += self.config["completes"].get(str(quest), [])
        if not keys:
            return []
        source = f"wiki-step-{quest}"
        self.doc["sources"][source] = self._page_source(self.steps.steps[quest][0])
        return [{"unlock": k, "confidence": "PROBABLE", "sources": [source]} for k in keys]

    def _timer(self, row: dict[str, str]) -> tuple[dict, set[int]] | None:
        """Horaire publié pour la page du succès, sinon pour le méta-événement dont elle fait partie."""
        page = self._page(row) or ""
        meta = wikitext.plain_link((self.pages.box(page, "Event") or {}).get("meta event", ""))
        return self.timers.find(page) or self.timers.find(meta)

    def _event(self, i: int, row: dict[str, str], action: dict[str, Any]) -> bool:
        """Rattache l'action à un événement. Faux si ni horaire ni déclencheur n'est sourcé."""
        if "location" not in action:
            return False
        key, page = f"gen-{i}", self._page(row) or ""
        event: dict[str, Any] = {"location": action["location"]}
        if timer := self._timer(row):
            event |= {"availability": "RECURRING", "confidence": "PROBABLE", "cycle": cycle_of(timer[0]["sequences"], timer[1]), "sources": ["wiki-timer"]}
            self.doc["sources"]["wiki-timer"] = {"type": "DOCUMENTATION", "url": timers.PAGE, "checked": self.src.url_dates[timers.URL]}
        else:
            box = self.pages.box(page, "Event") or {}
            before = " / ".join(x for x in (wikitext.plain_link(x) for x in box.get("previous", "").split(";")) if x)
            meta = wikitext.plain_link(box.get("meta event", ""))
            if before:
                trigger = {"fr": f"Suit l'événement (nom anglais) : {before}", "en": f"Follows the event: {before}"}
            elif meta and meta != page:
                trigger = {"fr": f"Fait partie du méta-événement (nom anglais) : {meta}", "en": f"Part of the meta event: {meta}"}
            else:
                return False
            source = f"wiki-page-{i}"
            self.doc["sources"][source] = self._page_source(page)
            event |= {"availability": "VARIABLE", "sources": [source]}
            for l in LANGS:
                self.out.texts[l][f"events.{key}.trigger"] = trigger[l]
        for l in LANGS:
            self.out.texts[l][f"events.{key}.title"] = self.ach[l][i]["name"]
        self.doc["events"][key] = event
        action["event"] = key
        return True

    def _page_source(self, page: str) -> dict[str, str]:
        return {"type": "DOCUMENTATION", "url": wiki_pages.url(page), "checked": self.src.page_dates[page]}

    def _page_box(self, row: dict[str, str]) -> dict[str, str]:
        return self.pages.box(self._page(row)) or {}

    def _zone_of(self, a: dict, row: dict[str, str]) -> str | None:
        """Carte nommée par le succès, sinon celle de sa page wiki."""
        if zone := self._zone(a):
            return zone
        box = self._page_box(row)
        for name in (box.get("location", ""), box.get("within", "")):
            if name in self.places:
                return self.places[name]
        if (timer := self._timer(row)) and timer[0]["name"] in self.maps.public:
            return timer[0]["name"]
        if coord := wikitext.coordinates(box):
            inside = self.maps.containing(coord, self.zone_names)
            if len(inside) == 1:
                return inside[0]
        return None

    def _category(self, category: dict, ids: list[int]) -> None:
        title, rows = category["name"], self.rows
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
            "sources": {"api-achievements": {"type": "API", "url": f"{API}/v2/achievements"}, self.source: self._page_source(title)},
            "unlocks": {}, "locations": {}, "events": {}, "objectives": {}, "actions": {}}
        box = self.pages.box(title, "Achievement category")
        self.access = wikitext.requires(box)
        quests = {i: self._quest(i, rows.get(i, {})) for i in kids}
        self.episodes = sorted({self.stories.quests["en"][q]["story"] for q in quests.values() if q})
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
            found = self.stories.quests_named(name)
            # Homonymes : seules les saisons du Monde vivant sont concernées ici.
            found = [q for q in found if self.stories.season_of(q)["name"].startswith(("Living World", "The Icebrood"))]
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
        """Un épisode dont la saison est offerte (D85) porte `access` : accès du compte qui l'ouvrent, l'un suffit."""
        key = self.config["episodes"].get(str(story), f"story-{story}")
        found = self._unlock(key, "ACCOUNT", "MANUAL", {l: self.stories.title(story, l) for l in LANGS})
        given = self.config.get("seasonAccess", {})
        owners = given.get("seasons", {}).get(self.stories.stories["en"][story]["season"])
        if owners and key in self.doc["unlocks"]:
            self.doc["unlocks"][key] |= {"access": owners, "sources": ["season-access"]}
            self.doc["sources"]["season-access"] = given["source"]
        return found

    def _access(self, tokens: list[str], stories: list[int], zone: str | None, key: str) -> list[Any]:
        """Conditions d'accès. Un épisode inconnu devient un accès à confirmer par le joueur."""
        out: list[Any] = []
        seasonal = False
        for t in sorted({TOKENS.get(t, t.replace("living world season ", "lws")) for t in tokens}):
            if t in EXPANSIONS:
                out.append(self._unlock(t, "ACCOUNT", "MANUAL", dict.fromkeys(LANGS, EXPANSIONS[t])))
            elif re.fullmatch(r"lws\d", t):
                seasonal = True
            elif t in self.episode_names:
                stories = list(dict.fromkeys([*stories, self.episode_names[t]])) if len(stories) < 2 else stories
            else:
                self.out.note(key, f"accès ({t})")
        if stories:
            parts = [self._episode(x) for x in stories]
            out.append(parts[0] if len(parts) == 1 else {"any": parts})
        elif seasonal and zone:
            info = self.maps.public[zone]
            names = {l: self.maps.name(info["id"], l) for l in LANGS}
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
        info = self.maps.public[zone]
        detail = self.maps.detail(info["id"])
        if detail is None:
            return None
        points = waypoints_of(detail)
        key = f"map-{info['id']}"
        self.doc["locations"].setdefault(key, {"kind": "ZONE", "map": info["id"], "waypoints": [w["id"] for w in points], "sources": ["api-maps"]})
        self.doc["sources"]["api-maps"] = {"type": "API", "url": f"{API}/v2/continents"}  # daté par _date_sources
        return key, points

    def _action(self, i: int, row: dict[str, str], quest: int | None) -> None:
        a, key = self.ach["en"][i], f"ach-{i}"
        zone = self._zone_of(a, row)
        count = a["tiers"][-1]["count"]
        kind, gaps = ("STORY", ()) if quest is not None else classify(a["name"])
        action: dict[str, Any] = {"type": kind, "scope": "CHARACTER", "repeat": UNLIMITED}
        if quest:
            if quest not in self.steps.steps:
                gaps += ("enchaînement de l'étape",)
            conditions = self._access(self.access, [self.stories.quests["en"][quest]["story"]], None, key)
            conditions.append(self._unlock(self._step_key(quest), "CHARACTER", "MANUAL", {
                "fr": f"Étape « {self.stories.quests['fr'][quest]['name']} » accessible",
                "en": f"“{self.stories.quests['en'][quest]['name']}” step available"}))
            if (step := self.doc["unlocks"].get(self._step_key(quest))) is not None:
                step["group"] = self._episode(self.stories.quests["en"][quest]["story"]).removeprefix("unlock:")
            action["quest"] = quest
        else:
            if quest == 0:
                gaps += ("étape d'histoire non identifiée",)
            box = self.pages.box(zone, "Location")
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
        if quest and (unlocks := self._unlocks(quest)):
            action["unlocks"] = unlocks
        action["sources"] = ["api-achievements", self.source]
        if quest is None:
            place = self._place(key, zone, row)
            if place:
                action["location"] = place
                if self.doc["locations"].get(place, {}).get("kind") == "POINT":
                    gaps = tuple(g for g in gaps if g != "lieu précis")
            else:
                gaps += ("carte",)
        if SCHEDULE in gaps and self._event(i, row, action):
            gaps = tuple(g for g in gaps if g != SCHEDULE)
        self.out.note(key, *gaps) if gaps else None
        name = f"gen-{i}"
        self.doc["actions"][name] = action
        for l in LANGS:
            self.out.texts[l][f"actions.{name}.title"] = fill_count(self.ach[l][i]["requirement"], count)

    def _sector(self, zone: str, name: str) -> list[float] | None:
        """Centre du secteur cité par le wiki, d'après l'API ; aucun si le nom manque ou n'est pas unique."""
        sectors = (self.maps.detail(self.maps.public[zone]["id"]) or {}).get("sectors", {}).values()
        found = [s["coord"] for s in sectors if s.get("name") and s["name"] == name.strip()]
        return found[0] if len(found) == 1 else None

    def _place(self, key: str, zone: str | None, row: dict[str, str]) -> str | None:
        if zone is None:
            return None
        located = self._map_location(zone)
        if located is None:
            return None
        map_key, points = located
        page = self._page(row)
        box = self._page_box(row)
        precise = wikitext.coordinates(box)
        coord = precise or self._sector(zone, box.get("location", ""))
        if coord is None:
            return map_key
        info = self.maps.public[zone]
        (x1, y1), (x2, y2) = info["continent_rect"]
        if not (x1 <= coord[0] <= x2 and y1 <= coord[1] <= y2):
            self.out.note(key, "coordonnées du wiki hors de la carte")
            return map_key
        point = f"point-{key[4:]}"
        source = f"wiki-page-{key[4:]}"
        self.doc["sources"][source] = self._page_source(page)
        self.doc["locations"][point] = {"kind": "POINT" if precise else "ZONE", "map": info["id"], "coord": coord,
                                        "waypoints": by_distance(coord, points),
                                        "confidence": "PROBABLE", "sources": [source] if precise else [source, "api-maps"]}
        if map_key in self.doc["locations"] and not any(a.get("location") == map_key for a in self.doc["actions"].values()):
            del self.doc["locations"][map_key]
        return point
