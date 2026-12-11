"""Catalogue de tous les succès visibles (D47, D73), au format des packs, sans guide.

Une action par succès, ou par carte quand le wiki situe ses éléments. Rien n'y dit si l'action est accessible :
chaque action porte `guide: false`. Un succès `dormant` (historique, festival, saison passée) n'est pas proposé
d'office ; un succès périodique n'a pas d'action (D36).
"""
from __future__ import annotations

import re
from typing import Any

from .generate import fill_count
from .sources import Sources
from .wrappers.achievements import Achievements
from .wrappers.maps import Maps

LANGS = ("fr", "en")
UNLIMITED = {"limit": "UNLIMITED", "confidence": "PROBABLE"}  # D42


def clean(text: str) -> str:
    """Sans balises de mise en forme du jeu."""
    return re.sub(r"<[^>]+>", "", text).strip()


def waypoints(src: Sources, maps: Maps, lang: str) -> dict[int, tuple[int, dict]]:
    """Waypoint vers carte et fiche, sur l'étage principal puis sur les cartes qui n'y sont pas."""
    found = {m["id"]: m for r in src.api("/v2/continents/1/floors/1", lang)["regions"].values() for m in r["maps"].values()}
    for m in maps.public.values():
        if m["id"] not in found and m.get("continent_id") == 1 and (detail := src.map_detail(m, lang)):
            found[m["id"]] = detail
    return {p["id"]: (m, p) for m in sorted(found) for p in found[m]["points_of_interest"].values() if p["type"] == "waypoint"}


def located(rec: dict[str, Any], places: dict[int, tuple[int, dict]]) -> dict[int, dict[str, list[int]]]:
    """Carte vers éléments situés et waypoints. Seulement les lignes du wiki reconnues par leur nom."""
    out: dict[int, dict[str, list[int]]] = {}
    for e in rec.get("elements", []):
        row = e.get("wiki", {})
        ids = [w["id"] for w in row.get("waypoints", []) if w.get("id") in places]
        if row.get("match") != "name" or not ids:
            continue
        spot = out.setdefault(places[ids[0]][0], {"elements": [], "waypoints": []})
        spot["elements"].append(e["index"])
        spot["waypoints"] += [w for w in ids if w not in spot["waypoints"] and places[w][0] == places[ids[0]][0]]
    return out


def acyclic(members: dict[str, list[str]]) -> dict[str, list[str]]:
    """Compositions sans cycle (R12) : celles qui en ferment un sont écartées."""
    kept: dict[str, list[str]] = {}

    def reaches(x: str, goal: str) -> bool:
        return x == goal or any(reaches(y, goal) for y in kept.get(x, []))
    for key, children in members.items():
        if not any(reaches(c, key) for c in children):
            kept[key] = children
    return kept


def assemble(records: list[dict[str, Any]], config: dict[str, Any], places: dict[str, dict[int, tuple[int, dict]]],
             map_names: dict[str, dict[int, str]]) -> tuple[dict[str, Any], dict[str, dict[str, str]]]:
    """Pack et textes par langue. `places` et `map_names` : langue, puis identifiant."""
    visible = {r["id"]: r for r in records if "category" in r}
    candidates = {}
    for i, r in visible.items():
        kids = [k for k in r.get("wiki", {}).get("members", []) if k in visible and k != i]
        if kids and r["tiers"][-1]["count"] <= len(kids):
            candidates[f"ach-{i}"] = [f"ach-{k}" for k in kids]
    members = acyclic(candidates)

    pack: dict[str, Any] = {"format": 1, "unlocks": {}, "events": {}, "locations": {}, "waypoints": {}, "objectives": {}, "actions": {},
                            "validations": {"api-counter": {"type": "API", "endpoint": "/v2/account/achievements", "scope": "ACCOUNT", "absent": "NOT_STARTED"}}}
    texts: dict[str, dict[str, str]] = {l: {} for l in LANGS}
    default = places[LANGS[0]]
    for i, r in visible.items():
        key, count = f"ach-{i}", r["tiers"][-1]["count"]
        periodic = bool(set(r["flags"]) & set(config["periodicFlags"]))
        dormant = periodic or str(r["category"]) in config["dormantCategories"] or r["group"] in config["dormantGroups"]
        pack["objectives"][key] = {
            "api": i, "name": r["name"]["en"], "scope": "ACCOUNT", "tiers": [t["count"] for t in r["tiers"]], "validation": "api-counter", "category": r["category"],
            **({"members": members[key], "completion": "EQUIVALENT"} if key in members else {}),
            **({"rewards": r["rewards"]} if "rewards" in r else {}), **({"dormant": True} if dormant else {})}
        for l in LANGS:
            texts[l][f"objectives.{key}.title"] = r["name"][l] or r["name"]["en"]
            for e in r.get("elements", []):
                label = clean((e.get("name") or e.get("text") or {}).get(l) or (e.get("name") or e.get("text") or {}).get("en") or "")
                hint = clean(e["text"][l]) if "name" in e and "text" in e else ""
                if label:
                    texts[l][f"elements.{key}.{e['index']}.title"] = label
                if hint:
                    texts[l][f"elements.{key}.{e['index']}.hint"] = hint
        if periodic or key in members:
            continue
        spots = located(r, default)
        placed = {e for s in spots.values() for e in s["elements"]}
        rest = [e["index"] for e in r.get("elements", []) if e["index"] not in placed]
        parts: list[tuple[str, list[int] | None, int | None]] = [(f"cat-{i}-{m}", s["elements"], m) for m, s in sorted(spots.items())]
        if rest or not parts:
            parts.append((f"cat-{i}", rest or None, None))
        for name, elements, where in parts:
            action: dict[str, Any] = {
                "type": "OTHER", "scope": "CHARACTER", "repeat": UNLIMITED, "guide": False,
                "conditions": {"all": [f"objective:ach-{p}" for p in r.get("prerequisites", []) if p in visible]},
                "contributes": [{"objective": key, "amount": 1, **({} if n is None else {"element": {"index": n}})} for n in (elements or [None])]}
            if where is not None:
                action["location"] = name
                pack["locations"][name] = {"kind": "ZONE", "map": where, "waypoints": spots[where]["waypoints"]}
                for w in spots[where]["waypoints"]:
                    pack["waypoints"][str(w)] = {"map": where, "coord": default[w][1]["coord"], "code": default[w][1]["chat_link"]}
            pack["actions"][name] = action
            for l in LANGS:
                wish = clean(fill_count(r.get("requirement", {}).get(l, ""), count)) or r["name"][l] or r["name"]["en"]
                texts[l][f"actions.{name}.title"] = wish
    for l in LANGS:
        blank = [k for k, v in texts[l].items() if not v.strip()]
        if blank:
            raise ValueError(f"catalogue, {l} : texte vide pour {blank[:5]}")
        for w, x in pack["waypoints"].items():
            texts[l][f"waypoints.{w}.title"] = places[l][int(w)][1]["name"]
            texts[l][f"maps.{x['map']}.title"] = map_names[l][x["map"]]
    return pack, texts


def build(src: Sources, records: list[dict[str, Any]], config: dict[str, Any], maps: Maps) -> tuple[dict[str, Any], dict[str, dict[str, str]]]:
    places = {l: waypoints(src, maps, l) for l in LANGS}
    ids = sorted({m for m, _ in places[LANGS[0]].values()})
    map_names = {l: {i: m["name"] for i, m in src.api_ids("/v2/maps", ids, l).items()} for l in LANGS}
    pack, texts = assemble(records, config, places, map_names)
    api = Achievements(src)
    chosen = {o["category"] for o in pack["objectives"].values()}
    group = {c: g for g in api.groups for c in g["categories"]}
    pack["categories"] = {str(c): {"group": group[c]["id"], "order": api.categories[c]["order"]} for c in sorted(chosen)}
    pack["groups"] = {g["id"]: {"order": g["order"]} for g in api.groups if any(group[c]["id"] == g["id"] for c in chosen)}
    for l in LANGS:
        names = {c["id"]: c["name"] for c in src.api("/v2/achievements/categories?ids=all", l)}
        texts[l] |= {f"categories.{c}.title": names[int(c)] for c in pack["categories"]}
        texts[l] |= {f"groups.{g['id']}.title": g["name"] for g in src.api("/v2/achievements/groups?ids=all", l) if g["id"] in pack["groups"]}
    return pack, texts
