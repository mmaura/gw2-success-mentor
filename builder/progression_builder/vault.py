"""Chambre forte du sorcier : saison, objectifs et récompenses, lus dans l'API publique (`/v2/wizardsvault`).

Le programme et l'avancement du joueur se lisent dans l'application, avec sa clé (I1, I2) : la période d'un objectif
(quotidien, hebdomadaire, spécial) n'est donnée que par cette lecture ; le fichier publie seulement les remises (D81).
"""
from __future__ import annotations

import re
from typing import Any

from .activities import targets
from .catalogue import LANGS, clean, icon
from .sources import Sources


def assemble(season: dict[str, Any], objectives: dict[str, list[dict]], listings: list[dict], items: dict[str, dict[int, dict]],
             currency: dict[str, dict], resets: dict[str, dict]) -> tuple[dict[str, Any], dict[str, dict[str, str]]]:
    """Pur : réponses de l'API par langue → données et textes. Un objet absent de l'API reste sans nom ni icône."""
    data: dict[str, Any] = {
        "season": {"start": season["start"], "end": season["end"]},
        "currency": {"id": currency[LANGS[0]]["id"], "icon": icon(currency[LANGS[0]]["icon"])},
        "resets": resets,
        "objectives": {f"wv-{o['id']}": {"api": o["id"], "track": o["track"], "acclaim": o["acclaim"]} for o in objectives[LANGS[0]]},
        "listings": {str(x["id"]): {"item": x["item_id"], "count": x["item_count"], "type": x["type"], "cost": x["cost"]}
                     for x in listings if x["id"] in season["listings"]},
        "items": {},
    }
    wanted = {x["item"] for x in data["listings"].values()}
    data["items"] = {str(i): {"icon": icon(x["icon"])} for i, x in sorted(items[LANGS[0]].items()) if i in wanted and x.get("icon")}
    texts: dict[str, dict[str, str]] = {}
    for l in LANGS:
        t = {"vault.season.title": season["title"], "vault.currency.title": currency[l]["name"]}
        t |= {f"objectives.wv-{o['id']}.title": clean(o["title"]) for o in objectives[l]}
        t |= {f"items.{i}.title": n for i, x in items[l].items() if i in wanted and (n := clean(x["name"]))}
        texts[l] = t
    return data, texts


class MatchError(ValueError):
    """Table des correspondances incohérente avec ses sources : rien n'est publié."""


def places_of(maps: list[dict]) -> dict[str, list[int]]:
    """Pur : nom de carte publique ou de région (`region_name`) → identifiants des cartes publiques, triés."""
    out: dict[str, set[int]] = {}
    for m in maps:
        if m.get("type") != "Public":
            continue
        for name in (m.get("name"), m.get("region_name")):
            if name:
                out.setdefault(name, set()).add(m["id"])
    return {n: sorted(ids) for n, ids in out.items()}


def aliases_of(config: dict[str, Any], places: dict[str, list[int]], pages: dict[str, str]) -> dict[str, list[int]]:
    """Pur : alias du wiki → cartes. Chaque carte doit figurer en lien sur la page citée, et exister dans l'API (I4)."""
    out: dict[str, list[int]] = {}
    for alias, a in config["aliases"].items():
        text = pages.get(a["wiki"])
        if text is None:
            raise MatchError(f"alias {alias} : page du wiki absente ({a['wiki']})")
        ids: set[int] = set()
        for name in a["maps"]:
            if f"[[{name}]]" not in text and f"[[{name}|" not in text:
                raise MatchError(f"alias {alias} : {name} n'est plus listée sur la page {a['wiki']}")
            if name not in places:
                raise MatchError(f"alias {alias} : carte inconnue de l'API : {name}")
            ids.update(places[name])
        out[alias] = sorted(ids)
    return out


def matches(objectives: list[dict], config: dict[str, Any], places: dict[str, list[int]]) -> tuple[dict[str, list[dict]], dict[str, str]]:
    """
    Pur : titre anglais de chaque objectif PvE → clauses `ObjectiveMatch` (D92), l'une suffit.
    Clause : `traits` (tous exigés), `kinds` (l'une), `maps`, `target`, `enemies` ; sans rien : « partout ». `whole` : une seule
    activité désignée remplit l'objectif (world boss : un boss ou les événements, propriétaire, D99).
    Rend aussi, par objectif écarté, la raison (aucune règle, lieu inconnu) : rien n'est deviné (I4).
    """
    rules = [(re.compile(r["pattern"]), r["clauses"]) for r in config["rules"]]
    traits, kinds = set(config["traits"]), set(config["kinds"])
    found: dict[str, list[dict]] = {}
    left: dict[str, str] = {}
    for o in objectives:
        if o["track"] != "PvE":
            continue
        key, title = f"wv-{o['id']}", o["title"]
        hit = next(((m, c) for r, c in rules if (m := r.match(title))), None)
        if hit is None:
            left[key] = "aucune règle"
            continue
        m, clauses = hit
        try:
            found[key] = [clause(c, m.groupdict(), places, traits, kinds) for c in clauses]
        except MatchError as error:
            left[key] = str(error)
    return found, left


def with_activities(clause: dict[str, Any], acts: dict[str, dict]) -> dict[str, Any]:
    """Pur : une clause à sorte d'activité reçoit les activités qu'elle désigne (`activities.targets()`), s'il y en a."""
    if "kinds" not in clause:
        return clause
    found = targets(acts, clause["kinds"], clause.get("target"))
    return {**clause, "activities": found} if found else clause


def types_of(config: dict[str, Any]) -> dict[str, list[str]]:
    """Pur : traits qu'apporte une action d'un guide selon son type (modèles du générateur, D54) ; vocabulaire contrôlé."""
    known = set(config["traits"])
    for kind, traits in config["actionTypes"].items():
        if unknown := set(traits) - known:
            raise MatchError(f"type {kind} : traits inconnus {sorted(unknown)}")
    return config["actionTypes"]


def clause(template: dict[str, Any], values: dict[str, str], places: dict[str, list[int]], traits: set[str], kinds: set[str]) -> dict[str, Any]:
    fill = lambda x: x.format(**values).strip()
    if unknown := (set(template.get("traits", [])) - traits) | (set(template.get("kinds", [])) - kinds):
        raise MatchError(f"vocabulaire inconnu : {sorted(unknown)}")
    out: dict[str, Any] = {k: template[k] for k in ("traits", "kinds", "whole") if k in template}
    if "place" in template:
        name = fill(template["place"])
        ids = places.get(name) or places.get(f"The {name}")
        if not ids:
            raise MatchError(f"lieu inconnu : {name}")
        out["maps"] = ids
    if "target" in template:
        out["target"] = fill(template["target"])
    if "enemies" in template:
        out["enemies"] = [fill(template["enemies"])]
    return out


def build(src: Sources, config: dict[str, Any], catalogue_config: dict[str, Any], match_config: dict[str, Any] | None = None,
          maps: list[dict] | None = None, acts: dict[str, dict] | None = None) -> tuple[dict[str, Any], dict[str, dict[str, str]], dict[str, str]]:
    """
    `config` : `builder/config/vault.json` ; remises quotidienne et hebdomadaire reprises du catalogue (D81).
    `match_config` (`config/vault-matches.json`) et `maps` (détails de `/v2/maps`) : correspondances publiées dans `match` (lot C) ;
    rend aussi les objectifs PvE sans correspondance, avec la raison. `acts` : activités publiées (lot E), désignées par les clauses
    à sorte d'activité (`activities`).
    """
    season = src.api("/v2/wizardsvault", daily=True)
    objectives = {l: src.api("/v2/wizardsvault/objectives?ids=all", l, daily=True) for l in LANGS}
    listings = src.api("/v2/wizardsvault/listings?ids=all", daily=True)
    ids = sorted({x["item_id"] for x in listings if x["id"] in season["listings"]} & set(src.api("/v2/items")))
    items = {l: src.api_ids("/v2/items", ids, l) for l in LANGS}
    currency = {l: src.api(f"/v2/currencies/{config['currency']}", l) for l in LANGS}
    periods = catalogue_config["periods"]
    resets = {"daily": periods["Daily"]["reset"], "weekly": periods["Weekly"]["reset"]}
    data, texts = assemble(season, objectives, listings, items, currency, resets)
    if match_config is not None and maps is not None:
        places = places_of(maps)
        places |= aliases_of(match_config, places, src.wiki([a["wiki"] for a in match_config["aliases"].values()]))
        found, left = matches(objectives["en"], match_config, places)
        for key, clauses in found.items():
            data["objectives"][key]["match"] = [with_activities(c, acts or {}) for c in clauses]
        data["types"] = types_of(match_config)
        return data, texts, left
    return data, texts, {}
