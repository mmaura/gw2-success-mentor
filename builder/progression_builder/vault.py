"""Chambre forte du sorcier : saison, objectifs et récompenses, lus dans l'API publique (`/v2/wizardsvault`).

Le programme et l'avancement du joueur se lisent dans l'application, avec sa clé (I1, I2) : la période d'un objectif
(quotidien, hebdomadaire, spécial) n'est donnée que par cette lecture ; le fichier publie seulement les remises (D81).
"""
from __future__ import annotations

from typing import Any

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


def build(src: Sources, config: dict[str, Any], catalogue_config: dict[str, Any]) -> tuple[dict[str, Any], dict[str, dict[str, str]]]:
    """`config` : `builder/config/vault.json` ; remises quotidienne et hebdomadaire reprises du catalogue (D81)."""
    season = src.api("/v2/wizardsvault", daily=True)
    objectives = {l: src.api("/v2/wizardsvault/objectives?ids=all", l, daily=True) for l in LANGS}
    listings = src.api("/v2/wizardsvault/listings?ids=all", daily=True)
    ids = sorted({x["item_id"] for x in listings if x["id"] in season["listings"]} & set(src.api("/v2/items")))
    items = {l: src.api_ids("/v2/items", ids, l) for l in LANGS}
    currency = {l: src.api(f"/v2/currencies/{config['currency']}", l) for l in LANGS}
    periods = catalogue_config["periods"]
    resets = {"daily": periods["Daily"]["reset"], "weekly": periods["Weekly"]["reset"]}
    return assemble(season, objectives, listings, items, currency, resets)
