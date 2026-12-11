"""Accès aux sources publiques, avec cache local. Aucune requête authentifiée (I2)."""
from __future__ import annotations

import datetime
import hashlib
import json
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

API = "https://api.guildwars2.com"
WIKI = "https://wiki.guildwars2.com"
AGENT = "gw2-success-mentor-builder/0.1"


class SourceError(Exception):
    """Source inaccessible ou réponse inattendue."""


class Missing(SourceError):
    """La ressource n'existe pas (404)."""


class Sources:
    def __init__(self, cache: Path, refresh: bool = False, offline: bool = False) -> None:
        self.cache, self.refresh, self.offline = cache, refresh, offline
        self.seen: set[str] = set()
        self.downloads = 0

    def get(self, url: str, pause: float) -> Any:
        """Renvoie le JSON de l'URL. Les 404 sont aussi mis en cache."""
        path = self.cache / (hashlib.sha256(url.encode()).hexdigest()[:24] + ".json")
        if path.exists() and (not self.refresh or url in self.seen):
            entry = json.loads(path.read_text())
        elif self.offline:
            raise SourceError(f"absent du cache : {url}")
        else:
            entry = {"url": url, "fetched": datetime.date.today().isoformat(), "data": self._download(url, pause)}
            self.cache.mkdir(parents=True, exist_ok=True)
            path.write_text(json.dumps(entry, ensure_ascii=False))
        self.seen.add(url)
        if entry["data"] is None:
            raise Missing(url)
        return entry["data"]

    def _download(self, url: str, pause: float) -> Any:
        for attempt in range(1, 5):
            time.sleep(pause)
            try:
                request = urllib.request.Request(url, headers={"User-Agent": AGENT})
                with urllib.request.urlopen(request, timeout=30) as response:
                    self.downloads += 1
                    return json.load(response)
            except urllib.error.HTTPError as error:
                if error.code == 404:
                    return None
                if error.code != 429 and error.code < 500:
                    raise SourceError(f"{error.code} {url}") from error
            except (urllib.error.URLError, TimeoutError, json.JSONDecodeError):
                pass
            time.sleep(attempt * 5)
        raise SourceError(f"échec répété : {url}")

    def api(self, path: str, lang: str = "en") -> Any:
        sep = "&" if "?" in path else "?"
        return self.get(f"{API}{path}{sep}v=latest&lang={lang}", 0.3)

    def api_ids(self, path: str, ids: list[int], lang: str = "en") -> dict[int, dict]:
        out: dict[int, dict] = {}
        for start in range(0, len(ids), 200):
            batch = ",".join(map(str, sorted(ids)[start:start + 200]))
            out.update({x["id"]: x for x in self.api(f"{path}?ids={batch}", lang)})
        if absent := sorted(set(ids) - set(out)):
            raise SourceError(f"{path} : identifiants absents {absent}")
        return out

    def wiki(self, titles: list[str]) -> dict[str, str]:
        """Wikitexte par titre demandé (redirections suivies). Titre absent : clé absente."""
        out: dict[str, str] = {}
        todo = sorted(set(titles))
        batches = [todo[n:n + 40] for n in range(0, len(todo), 40)]
        while batches:
            batch = batches.pop(0)
            query = urllib.parse.urlencode({"action": "query", "format": "json", "formatversion": 2, "redirects": 1,
                                            "prop": "revisions", "rvprop": "content", "rvslots": "main",
                                            "titles": "|".join(batch)})
            if len(query) > 1800 and len(batch) > 1:  # adresse trop longue : refusée par le wiki
                half = len(batch) // 2
                batches[:0] = [batch[:half], batch[half:]]
                continue
            q = self.get(f"{WIKI}/api.php?{query}", 1.0)["query"]
            target = {x["from"]: x["to"] for x in q.get("normalized", []) + q.get("redirects", [])}
            text = {p["title"]: p["revisions"][0]["slots"]["main"]["content"] for p in q["pages"] if "revisions" in p}
            for title in batch:
                final = title
                for _ in range(3):
                    final = target.get(final, final)
                if final in text:
                    out[title] = text[final]
        return out

    def wiki_embedding(self, template: str) -> list[str]:
        """Pages (espace principal) qui emploient un modèle."""
        out: list[str] = []
        more: dict[str, str] = {}
        while True:
            query = urllib.parse.urlencode({"action": "query", "format": "json", "formatversion": 2, "list": "embeddedin",
                                            "eititle": template, "einamespace": 0, "eilimit": 500, **more})
            data = self.get(f"{WIKI}/api.php?{query}", 1.0)
            out += [p["title"] for p in data["query"]["embeddedin"]]
            if "continue" not in data:
                return out
            more = data["continue"]

    def map_detail(self, info: dict, lang: str = "en") -> dict | None:
        """Carte avec waypoints ; l'étage par défaut ne la contient pas toujours."""
        for floor in dict.fromkeys([info["default_floor"], *sorted(info["floors"])]):
            try:
                return self.api(f"/v2/continents/{info['continent_id']}/floors/{floor}/regions/{info['region_id']}/maps/{info['id']}", lang)
            except Missing:
                continue
        # La région annoncée par /v2/maps peut être fausse (Ember Bay) : chercher dans l'étage complet.
        floor = self.api(f"/v2/continents/{info['continent_id']}/floors/{info['default_floor']}", lang)
        for region in floor["regions"].values():
            if found := region["maps"].get(str(info["id"])):
                return found
        return None
