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
from .events import FRENCH
from .sources import Sources
from .wrappers.maps import Maps
from .wrappers import fractals
from .wrappers.timers import URL, cycle_of
from .wrappers.wiki_contents import WikiContents
from .wrappers.wiki_rewards import Rewards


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


def guaranteed(rows: list[dict[str, Any]], limits: dict[str, str]) -> tuple[list[dict[str, Any]], list[str]]:
    """
    Pur (D97) : récompenses garanties d'une page. Ligne `Guaranteed` seulement, encore disponible ; une note est une condition
    (échec, CM, participation, maîtrise) qui l'écarte, sauf une limite connue (`limits` : note en minuscules → période).
    Rend les récompenses `{name, qty, limit?}` sans doublon, et les lignes écartées pour relecture.
    """
    out: list[dict[str, Any]] = []
    left: list[str] = []
    for r in rows:
        if r["chance"] != ["Guaranteed"] or len(r["item"]) != 1 or any(a.lower() != "current" for a in r["availability"]):
            continue
        notes = [n.strip().lower() for n in r["notes"] if n.strip()]
        if any(n not in limits for n in notes):
            left.append(f"{r['item'][0]} ({'; '.join(r['notes'])})")
            continue
        found = {"name": r["item"][0], "qty": r["qty"][0] if r["qty"] else "1", **({"limit": limits[notes[0]]} if notes else {})}
        if found not in out:
            out.append(found)
    return out, left


def fractal_scales(text: str) -> dict[str, list[int]]:
    """
    Pur : échelles de chaque fractale, lues dans le premier `#switch` de `Template:Fractal info` (« | Nom = 1, 28, 52, 91 »).
    Les échelles 1 à 100 doivent y figurer chacune une fois : sinon le modèle a changé de forme, erreur.
    """
    block = text.split("#switch", 1)[1].split("#default", 1)[0] if "#switch" in text else ""
    out = {name.strip(): [int(x) for x in scales.split(",")] for name, scales in re.findall(r"\|\s*([^=|{}]+?)\s*=\s*([\d,\s]+?)\s*(?=\n)", block)}
    found = sorted(x for v in out.values() for x in v)
    if found != list(range(1, 101)):
        raise ValueError("Template:Fractal info : échelles 1 à 100 attendues une fois chacune")
    return out


def french_title(text: str | None, linked: dict[str, str], page: str) -> str | None:
    """Pur : nom français d'une page anglaise, par son lien `[[fr:…]]`, sinon par le lien inverse du wiki français ; sans « (fractale) »."""
    found = FRENCH.search(text or "")
    title = found[1].strip() if found else linked.get(page)
    return re.sub(r"\s*\([^)]*\)$", "", title) if title else None


def timed_pages(activities: dict[str, dict], short: dict[str, str]) -> dict[str, list[str]]:
    """Pur : pages anglaises où chercher le nom français d'une activité à horaire, dans l'ordre (D98) : nom du boss, puis page de l'activité."""
    return {i: ([short[i]] if a["kind"] == "WORLD_BOSS" and short.get(i) else []) + [a["wiki"]]
            for i, a in activities.items() if "cycle" in a}


def timed_french(candidates: dict[str, list[str]], pages: dict[str, str], linked: dict[str, str]) -> dict[str, str]:
    """Pur : nom français de chaque activité, première page qui en donne un (`[[fr:…]]`, sinon lien inverse) ; sans nom : absente (anglais affiché)."""
    out: dict[str, str] = {}
    for ident, tried in candidates.items():
        if found := next((t for p in tried if (t := french_title(pages.get(p), linked, p))), None):
            out[ident] = found
    return out


def fractal_activities(scales: dict[str, list[int]], entry: int, titles: dict[str, str], actions: dict[str, dict],
                       config: dict[str, Any]) -> tuple[dict[str, dict], dict[str, list[str]]]:
    """
    Pur (D96) : une activité `FRACTAL` par fractale, sans horaire, sur la carte d'entrée `entry`. `titles` : succès → titre anglais.
    Actions incluses : celles du catalogue qui remplissent une quotidienne désignant la fractale, par son nom ou son échelle.
    Rend les activités et, par activité, ses succès désignés.
    """
    rules = config["fractals"]
    by_name = {n: f"act-fractal-{slug(n)}" for n in scales}
    by_scale = {x: by_name[n] for n, v in scales.items() for x in v}
    designated: dict[str, list[str]] = {i: [] for i in by_name.values()}
    for objective, title in sorted(titles.items()):
        if (m := re.fullmatch(rules["byName"], title)) and m[1] in by_name:
            designated[by_name[m[1]]].append(objective)
        elif (m := re.fullmatch(rules["byScale"], title)) and int(m[1]) in by_scale:
            designated[by_scale[int(m[1])]].append(objective)
    out = {}
    for name, ident in sorted(by_name.items(), key=lambda x: x[1]):
        wanted = set(designated[ident])
        included = sorted(a for a, x in actions.items() if any(c["objective"] in wanted for c in x.get("contributes", [])))
        page = f"{name} Fractal"
        out[ident] = {"kind": "FRACTAL", "map": entry, "traits": config["traits"]["FRACTAL"], "scales": sorted(scales[name]),
                      "names": [page], "wiki": page, "actions": included}
    return out, designated


META = "Is part of meta event"


def event_counts(pages: list[str], meta_of: dict[str, list[str]], members_of: dict[str, list[str]]) -> dict[str, int]:
    """
    Pur : nombre maximal d'événements d'une page d'activité (Q52, D101). Son méta-événement est la valeur de « Is part of meta
    event » de la page, sinon la page elle-même ; on compte les pages qui en font partie, hors la page du méta-événement ; une
    page qui est elle-même un méta-événement compte pour ses propres événements. Rien de connu : 1.
    """
    def count(meta: str, seen: frozenset[str]) -> int:
        inner = [p for p in members_of.get(meta, []) if p != meta and p not in seen]
        return sum(count(p, seen | {meta}) if members_of.get(p) else 1 for p in inner)
    out: dict[str, int] = {}
    for page in pages:
        meta = (meta_of.get(page) or [page])[0]
        out[page] = max(1, count(meta, frozenset()))
    return out


def meta_members(src: Sources, pages: list[str]) -> tuple[dict[str, list[str]], dict[str, list[str]]]:
    """Méta-événement de chaque page, puis pages de chaque méta-événement, sous-méta-événements compris (wiki, propriété sémantique)."""
    meta_of: dict[str, list[str]] = {}
    for n in range(0, len(pages), 8):  # le wiki refuse davantage de valeurs à la fois
        found = src.wiki_ask("[[" + "||".join(pages[n:n + 8]) + "]]", [META], 100)
        meta_of.update({k: [x["fulltext"] for x in v[META]] for k, v in found.items()})
    members_of: dict[str, list[str]] = {}
    todo = sorted({(meta_of.get(p) or [p])[0] for p in pages})
    while todo:
        found = src.wiki_ask_each("", META, todo, [META])
        members_of.update({m: sorted(found.get(m, {})) for m in todo})
        todo = sorted({p for m in todo for p in members_of[m] if p != m} - set(members_of))
    return meta_of, members_of


def build(src: Sources, config: dict[str, Any], maps: Maps, catalogue: dict[str, Any], english: dict[str, str]
          ) -> tuple[dict[str, Any], dict[str, dict[str, str]], dict[str, str], dict[str, list[str]]]:
    """
    Fichier d'horaires du wiki (relu chaque jour) ; points de passage et cartes de l'API, comme le catalogue.
    Rend aussi, par page d'activité à horaire, les récompenses écartées à relire (D97).
    Fractales (D96) : échelles du wiki anglais, carte d'entrée publique de l'API, quotidiennes du catalogue (`english` : ses textes anglais).
    """
    timers = src.get(URL, daily=True)
    rules = config["fractals"]
    if rules["entryMap"] not in maps.public:
        raise ValueError(f"carte d'entrée des fractales inconnue de l'API : {rules['entryMap']}")
    prefix, suffix = "objectives.", ".title"
    titles = {k[len(prefix):-len(suffix)]: v for k, v in english.items() if k.startswith(prefix) and k.endswith(suffix) and k.count(".") == 2}
    frac, _ = fractal_activities(fractal_scales(fractals.template(src)), maps.public[rules["entryMap"]]["id"], titles,
                                 catalogue["actions"], config)
    pages = src.wiki([a["wiki"] for a in frac.values()])
    linked = fractals.french_links(src, rules["frenchPage"])
    places = {l: places_of(src, maps, l) for l in LANGS}
    points = [(m, p) for m, p in places["en"].values() if p.get("chat_link")]
    waypoints = {p["chat_link"]: m for m, p in points}
    coords = {p["chat_link"]: p["coord"] for _, p in points if "coord" in p}
    names = {name: m["id"] for name, m in maps.public.items()}
    activities, titles, left = assemble(timers, waypoints, names, config, coords)
    if clash := set(activities) & set(frac):
        raise ValueError(f"activité en double : {sorted(clash)[0]}")
    # Noms français des activités à horaire (D98) : liens entre langues des pages anglaises, sinon lien inverse du wiki français.
    tried = timed_pages(activities, {i: titles[f"activities.{i}.title"] for i in activities})
    timed_text = src.wiki(sorted({p for ps in tried.values() for p in ps}))
    unlinked = sorted({p for ps in tried.values() for p in ps if not FRENCH.search(timed_text.get(p) or "")})
    timed_fr = timed_french(tried, timed_text, fractals.french_backlinks(src, unlinked))
    activities.update(frac)
    titles.update({f"activities.{i}.title": a["wiki"] for i, a in frac.items()})
    # Récompenses garanties (D97) des activités à horaire, d'après les sous-objets du wiki ; objet nommé par l'API si sa page a un seul identifiant.
    given = Rewards(src).given_by(sorted({a["wiki"] for a in activities.values() if "cycle" in a}))
    review: dict[str, list[str]] = {}
    for ident, a in activities.items():
        if "cycle" not in a:
            continue
        found, dropped = guaranteed(given.get(a["wiki"], []), config["rewardLimits"])
        if found:
            a["rewards"] = found
        review[a["wiki"]] = dropped if found or dropped else ["aucune récompense garantie enregistrée"]
    # Nombre maximal d'événements d'une activité à horaire (Q52, D101), pour les objectifs « terminer N événements ».
    timed = sorted({a["wiki"] for a in activities.values() if "cycle" in a})
    counts = event_counts(timed, *meta_members(src, timed))
    for a in activities.values():
        if "cycle" in a and counts.get(a["wiki"], 1) > 1:
            a["events"] = counts[a["wiki"]]
    # Identifiant du wiki absent de l'API : objet nommé par le wiki seul.
    known = set(src.api("/v2/items"))
    ids = WikiContents(src).ids(sorted({r["name"] for a in activities.values() for r in a.get("rewards", [])}))
    for a in activities.values():
        for r in a.get("rewards", []):
            if len(ids.get(r["name"], [])) == 1 and ids[r["name"]][0] in known:
                r["item"] = ids[r["name"]][0]
    items = sorted({r["item"] for a in activities.values() for r in a.get("rewards", []) if "item" in r})
    item_names = {l: {i: x["name"] for i, x in src.api_ids("/v2/items", items, l).items()} for l in LANGS}
    used = sorted({a["map"] for a in activities.values()})
    map_names = {l: {i: m["name"] for i, m in src.api_ids("/v2/maps", used, l).items()} for l in LANGS}
    texts: dict[str, dict[str, str]] = {}
    for l in LANGS:
        # Noms d'activités : ceux du wiki anglais ; en français, par les liens entre langues, sinon l'anglais (D43).
        words = {**titles, **{f"maps.{i}.title": map_names[l][i] for i in used}, **{f"items.{i}.title": n for i, n in item_names[l].items()}}
        if l == "fr":
            # Fractales (D96), activités à horaire (D98).
            words.update({f"activities.{i}.title": t for i, a in frac.items() if (t := french_title(pages.get(a["wiki"]), linked, a["wiki"]))})
            words.update({f"activities.{i}.title": t for i, t in timed_fr.items()})
        for a in activities.values():
            w = a.get("waypoint")
            if w and w["id"] in places[l]:
                words[f"waypoints.{w['id']}.title"] = places[l][w["id"]][1]["name"]
        texts[l] = words
    return {"activities": activities}, texts, left, review
