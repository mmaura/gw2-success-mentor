"""Accès aux sources publiques. Aucune requête authentifiée (I2).

Sobriété (D58) : seul point de passage vers l'extérieur ; une donnée en cache n'est jamais redemandée sans motif,
une page wiki n'est retéléchargée que si sa révision a changé, les requêtes sont groupées, successives, espacées,
compressées et plafonnées par exécution ; un refus arrête tout.
"""
from __future__ import annotations

import datetime
import gzip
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
WIKI_FR = "https://wiki-fr.guildwars2.com"  # noms français absents du wiki anglais (D96)
AGENT = "gw2-success-mentor-builder/0.1"


class SourceError(Exception):
    """Source inaccessible ou réponse inattendue."""


class Missing(SourceError):
    """La ressource n'existe pas (404)."""


class Sources:
    """`max_age` : âge en jours au-delà duquel une donnée est revérifiée (absent : jamais).
    `budget` : nombre maximal de requêtes ; au-delà, l'exécution s'arrête et pourra être reprise grâce au cache."""

    PAUSES = {API: 0.3, WIKI: 2.0}

    def __init__(self, cache: Path, max_age: int | None = None, offline: bool = False, budget: int = 200) -> None:
        self.cache, self.max_age, self.offline, self.budget = cache, max_age, offline, budget
        self.downloads = 0
        # Date de vérification de ce qui a été lu pendant l'exécution.
        self.url_dates: dict[str, str] = {}
        self.page_dates: dict[str, str] = {}

    def _path(self, kind: str, key: str) -> Path:
        return self.cache / kind / (hashlib.sha256(key.encode()).hexdigest()[:24] + ".json")

    def _fresh(self, day: str) -> bool:
        if self.offline or self.max_age is None:
            return True
        return (datetime.date.today() - datetime.date.fromisoformat(day)).days <= self.max_age

    def get(self, url: str, daily: bool = False) -> Any:
        """Renvoie le JSON de l'URL. Les 404 sont aussi mis en cache. `daily` : relu chaque jour, sauf hors ligne."""
        path = self._path("", url)
        entry = json.loads(path.read_text()) if path.exists() else None
        today = datetime.date.today().isoformat()
        if entry is None or not self._fresh(entry["fetched"]) or (daily and not self.offline and entry["fetched"] != today):
            data = self._download(url)
            if data is None and entry is not None and entry["data"] is not None:
                raise self._vanished(url, path)
            entry = {"url": url, "fetched": today, "data": data}
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(json.dumps(entry, ensure_ascii=False))
        self.url_dates[url] = entry["fetched"]
        if entry["data"] is None:
            raise Missing(url)
        return entry["data"]

    @staticmethod
    def _vanished(what: str, path: Path) -> SourceError:
        return SourceError(f"disparu de la source, ancienne donnée conservée : {what} ; relancer plus tard, "
                           f"ou supprimer {path} si c'est définitif")

    def oldest(self, prefix: str) -> str:
        """Date de vérification la plus ancienne parmi les adresses lues commençant ainsi."""
        return min(d for url, d in self.url_dates.items() if url.startswith(prefix))

    def _download(self, url: str) -> Any:
        if self.offline:
            raise SourceError(f"absent du cache : {url}")
        wiki = url.startswith((WIKI, WIKI_FR))
        # Une requête sémantique qui échoue est sans doute trop lourde : ne pas insister.
        tries = 1 if "action=ask" in url else 3
        reason = ""
        for attempt in range(1, tries + 1):
            if self.downloads >= self.budget:
                raise SourceError(f"plafond de {self.budget} requêtes atteint ; relancer plus tard pour poursuivre")
            time.sleep(self.PAUSES[WIKI if wiki else API])
            self.downloads += 1
            wait = attempt * 10
            try:
                # maxlag : le wiki refuse de lui-même la requête quand il est chargé.
                full = url + ("&maxlag=5" if wiki and "/api.php?" in url else "")
                request = urllib.request.Request(full, headers={"User-Agent": AGENT, "Accept-Encoding": "gzip"})
                with urllib.request.urlopen(request, timeout=60) as response:
                    body = response.read()
                    if response.headers.get("Content-Encoding") == "gzip":
                        body = gzip.decompress(body)
                    data = json.loads(body)
                    if not (wiki and isinstance(data, dict) and "error" in data):
                        return data
                    if data["error"].get("code") != "maxlag":
                        raise SourceError(f"{data['error']} {url}")
                    reason = "serveur chargé (maxlag)"
                    wait = self._delay(response.headers, wait)
            except urllib.error.HTTPError as error:
                if error.code == 404:
                    return None
                if error.code != 429 and error.code < 500:
                    raise SourceError(f"{error.code} {url}") from error
                reason = f"HTTP {error.code}"
                wait = self._delay(error.headers, wait)
            except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as error:
                reason = f"{type(error).__name__} {error}"
            if attempt < tries:
                time.sleep(wait)
        raise SourceError(f"échec ({reason}) : {url}")

    @staticmethod
    def _delay(headers: Any, default: int) -> int:
        """Attente demandée par le serveur."""
        asked = headers.get("Retry-After", "")
        if not asked.isdigit():
            return default
        if int(asked) > 300:
            raise SourceError(f"le serveur demande {asked} s d'attente ; relancer plus tard")
        return max(int(asked), default)

    def api(self, path: str, lang: str = "en", daily: bool = False) -> Any:
        sep = "&" if "?" in path else "?"
        return self.get(f"{API}{path}{sep}v=latest&lang={lang}", daily)

    def api_ids(self, path: str, ids: list[int], lang: str = "en") -> dict[int, dict]:
        out: dict[int, dict] = {}
        for start in range(0, len(ids), 200):
            batch = ",".join(map(str, sorted(ids)[start:start + 200]))
            out.update({x["id"]: x for x in self.api(f"{path}?ids={batch}", lang)})
        if absent := sorted(set(ids) - set(out)):
            raise SourceError(f"{path} : identifiants absents {absent}")
        return out

    def save_page(self, title: str, entry: dict[str, Any]) -> None:
        path = self._path("pages", title)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(entry, ensure_ascii=False))

    def _page(self, title: str) -> dict[str, Any] | None:
        path = self._path("pages", title)
        return json.loads(path.read_text()) if path.exists() else None

    def wiki(self, titles: list[str]) -> dict[str, str]:
        """Wikitexte par titre demandé (redirections suivies). Titre absent : clé absente."""
        pages = {t: self._page(t) for t in sorted(set(titles))}
        known = {t for t, p in pages.items() if p and p["text"] is not None}
        stale = [t for t, p in pages.items() if p and not self._fresh(p["checked"])]
        today = datetime.date.today().isoformat()
        # Pages anciennes : comparer d'abord les révisions, sans télécharger les textes.
        for title, (_, page) in self._wiki_query(stale, {"prop": "info"}).items():
            if page.get("lastrevid") is not None and page["lastrevid"] == pages[title]["revision"]:
                pages[title]["checked"] = today
                self.save_page(title, pages[title])
            else:
                pages[title] = None
        absent = [t for t, p in pages.items() if p is None]
        content = {"prop": "revisions", "rvprop": "ids|content", "rvslots": "main"}
        for title, (final, page) in self._wiki_query(absent, content).items():
            revision = page["revisions"][0] if "revisions" in page else None
            if revision is None and title in known:
                raise self._vanished(title, self._path("pages", title))
            pages[title] = {"title": title, "page": final, "revision": revision["revid"] if revision else None,
                            "checked": today, "text": revision["slots"]["main"]["content"] if revision else None}
            self.save_page(title, pages[title])
        if lost := [t for t in sorted(known) if pages[t] is None]:
            raise self._vanished(lost[0], self._path("pages", lost[0]))
        self.page_dates.update({t: p["checked"] for t, p in pages.items() if p})
        return {t: p["text"] for t, p in pages.items() if p and p["text"] is not None}

    def _wiki_query(self, titles: list[str], params: dict[str, str]) -> dict[str, tuple[str, dict]]:
        """Interroge les pages par lots ; renvoie, par titre demandé, le titre final et la page."""
        out: dict[str, tuple[str, dict]] = {}
        batches = [titles[n:n + 50] for n in range(0, len(titles), 50)]
        while batches:
            batch = batches.pop(0)
            query = urllib.parse.urlencode({"action": "query", "format": "json", "formatversion": 2, "redirects": 1,
                                            **params, "titles": "|".join(batch)})
            if len(query) > 1800 and len(batch) > 1:  # adresse trop longue : refusée par le wiki
                half = len(batch) // 2
                batches[:0] = [batch[:half], batch[half:]]
                continue
            # Hors du cache des URL : chaque page a le sien.
            q = (self._download(f"{WIKI}/api.php?{query}") or {}).get("query", {})
            target = {x["from"]: x["to"] for x in q.get("normalized", []) + q.get("redirects", [])}
            found = {p["title"]: p for p in q.get("pages", [])}
            for title in batch:
                final = title
                for _ in range(3):
                    final = target.get(final, final)
                if final in found:
                    out[title] = (final, found[final])
        return out

    def wiki_ask(self, conditions: str, fields: list[str], page: int = 500) -> dict[str, dict[str, list]]:
        """Requête sémantique : sujet vers champs. Coûteuse pour le wiki : peu de requêtes, peu de champs."""
        out: dict[str, dict[str, list]] = {}
        offset = 0
        while True:
            query = "|".join([conditions, *(f"?{f}" for f in fields), f"limit={page}", f"offset={offset}"])
            args = urllib.parse.urlencode({"action": "ask", "format": "json", "formatversion": 2, "query": query})
            data = self.get(f"{WIKI}/api.php?{args}")
            results = data["query"]["results"]
            out.update({k: v["printouts"] for k, v in (results.items() if isinstance(results, dict) else [])})
            following = data.get("query-continue-offset")
            if following is None or following <= offset:
                return out
            offset = following

    def wiki_ask_each(self, conditions: str, field: str, values: list[Any], fields: list[str]) -> dict[Any, dict[str, dict[str, list]]]:
        """Requête sémantique par valeur d'un champ, mise en cache valeur par valeur ; seules les absentes sont demandées."""
        def path(value: Any) -> Path:
            return self._path("ask", json.dumps([conditions, field, sorted(fields), value]))
        out: dict[Any, dict[str, dict[str, list]]] = {}
        for value in values:
            if path(value).exists():
                entry = json.loads(path(value).read_text())
                if self._fresh(entry["checked"]):
                    out[value] = entry["results"]
        todo = [v for v in values if v not in out]
        for n in range(0, len(todo), 8):  # le wiki refuse davantage de valeurs à la fois
            batch = todo[n:n + 8]
            results = self.wiki_ask(f"{conditions}[[{field}::" + "||".join(map(str, batch)) + "]]", fields, 100)
            for value in batch:
                out[value] = {k: v for k, v in results.items() if value in [x["fulltext"] if isinstance(x, dict) else x for x in v[field]]}
                self._write_ask(path(value), value, out[value])
        return out

    @staticmethod
    def _write_ask(path: Path, value: Any, results: dict) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps({"value": value, "checked": datetime.date.today().isoformat(), "results": results}, ensure_ascii=False))

    def wiki_embedding(self, template: str) -> list[str]:
        """Pages (espace principal) qui emploient un modèle."""
        out: list[str] = []
        more: dict[str, str] = {}
        while True:
            query = urllib.parse.urlencode({"action": "query", "format": "json", "formatversion": 2, "list": "embeddedin",
                                            "eititle": template, "einamespace": 0, "eilimit": 500, **more})
            data = self.get(f"{WIKI}/api.php?{query}")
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
