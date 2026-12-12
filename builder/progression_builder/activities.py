"""Activités (D92, lot E) : méta-événements, world boss et convergences, tirés du fichier d'horaires du wiki.

Horaire : règle cyclique (D32) des segments de l'activité. Carte : celle du point de passage cité (étage de la Tyrie, API),
sinon le nom du segment, sinon celui de l'entrée, s'ils sont des noms de cartes publiques. Sans carte, l'activité est écartée.
"""
from __future__ import annotations

import base64
import binascii
import re
from typing import Any

from .catalogue import LANGS, waypoints as places_of
from .sources import Sources
from .wrappers.maps import Maps
from .wrappers.timers import URL, cycle_of


def waypoint_id(code: str) -> int | None:
    """Pur : identifiant du point d'intérêt d'un code de chat « [&B…] » (octet 0x04 puis identifiant sur 4 octets, petit-boutiste)."""
    m = re.fullmatch(r"\[&([A-Za-z0-9+/=]+)\]", code)
    if not m:
        return None
    try:
        raw = base64.b64decode(m.group(1), validate=True)
    except binascii.Error:
        return None
    return int.from_bytes(raw[1:5], "little") if len(raw) >= 5 and raw[0] == 0x04 else None


def slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def assemble(timers: dict[str, Any], waypoints: dict[str, int], maps: dict[str, int], config: dict[str, Any],
             coords: dict[str, list[float]] | None = None) -> tuple[dict[str, dict], dict[str, str], dict[str, str]]:
    """
    Pur. `waypoints` : code de chat → carte ; `maps` : nom anglais de carte publique → carte ; `coords` : code → position.
    Rend les activités, leurs noms anglais (`activities.<id>.title`) et les écartées avec leur raison.
    """
    out: dict[str, dict] = {}
    titles: dict[str, str] = {}
    left: dict[str, str] = {}
    for key, entry in timers["events"].items():
        if key in config["skipEntries"]:
            continue
        kind = config["kinds"].get(key, config["defaultKind"])
        groups: dict[tuple[str, int], dict] = {}
        for number, segment in entry["segments"].items():
            name, link = segment.get("name", ""), segment.get("link")
            if not name and not link:
                continue
            if link in config["skipLinks"] or (not link and name in config["skipNames"]):
                continue
            code = segment.get("chatlink")
            place = waypoints.get(code) if code else None
            place = place or maps.get(name) or maps.get(entry["name"])
            title = link.split("#")[0] if link else name
            if place is None:
                left[f"{key}/{title}"] = "carte inconnue"
                continue
            group = groups.setdefault((title, place), {"segments": set(), "names": [], "code": code})
            group["segments"].add(int(number))
            group["names"].append(name)
            group["code"] = group["code"] or code
        for (title, place), g in groups.items():
            named = sorted({n for n in g["names"] if n})
            # World boss : le nom du boss (segment) plutôt que la phrase de l'événement.
            short = named[0] if kind == "WORLD_BOSS" and len(named) == 1 else title
            ident = f"act-{slug(short)[:40].strip('-')}" + (f"-{place}" if sum(t == title for t, _ in groups) > 1 else "")
            if ident in out:
                raise ValueError(f"activité en double : {ident}")
            out[ident] = {
                "kind": kind, "map": place, "traits": config["traits"][kind], "cycle": cycle_of(entry["sequences"], g["segments"]),
                "names": sorted(set(named) | {title}), "wiki": title,
                **({"waypoint": {"id": wid, "code": g["code"], **({"coord": coords[g["code"]]} if g["code"] in (coords or {}) else {})}}
                   if g["code"] and (wid := waypoint_id(g["code"])) is not None else {}),
            }
            titles[f"activities.{ident}.title"] = short
    return out, titles, left


def targets(activities: dict[str, dict], kinds: list[str], target: str | None) -> list[str]:
    """
    Pur : activités désignées par une clause de la chambre forte (sorte et cible nommée). Un nom correspond si, sans « the »
    initial et sans casse, il est égal à la cible ou en est la fin (« Inquest Golem Mark II » ↔ « Golem Mark II »).
    """
    norm = lambda s: re.sub(r"^the ", "", s.strip().lower())
    found = []
    for ident, a in sorted(activities.items()):
        if a["kind"] not in kinds:
            continue
        if target is None or any(norm(target) == norm(n) or norm(target).endswith(" " + norm(n)) for n in a["names"]):
            found.append(ident)
    return found


def build(src: Sources, config: dict[str, Any], maps: Maps) -> tuple[dict[str, Any], dict[str, dict[str, str]], dict[str, str]]:
    """Fichier d'horaires du wiki (relu chaque jour) ; points de passage et cartes de l'API, comme le catalogue."""
    timers = src.get(URL, daily=True)
    places = {l: places_of(src, maps, l) for l in LANGS}
    points = [(m, p) for m, p in places["en"].values() if p.get("chat_link")]
    waypoints = {p["chat_link"]: m for m, p in points}
    coords = {p["chat_link"]: p["coord"] for _, p in points if "coord" in p}
    names = {name: m["id"] for name, m in maps.public.items()}
    activities, titles, left = assemble(timers, waypoints, names, config, coords)
    used = sorted({a["map"] for a in activities.values()})
    map_names = {l: {i: m["name"] for i, m in src.api_ids("/v2/maps", used, l).items()} for l in LANGS}
    texts: dict[str, dict[str, str]] = {}
    for l in LANGS:
        # Noms d'activités : ceux du wiki anglais ; le français reste à sourcer (affiché en anglais, D43).
        words = {**titles, **{f"maps.{i}.title": map_names[l][i] for i in used}}
        for a in activities.values():
            w = a.get("waypoint")
            if w and w["id"] in places[l]:
                words[f"waypoints.{w['id']}.title"] = places[l][w["id"]][1]["name"]
        texts[l] = words
    return {"activities": activities}, texts, left
