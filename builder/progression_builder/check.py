"""Contrôle d'un pack complet (manuel et généré réunis)."""
from __future__ import annotations

from typing import Any

KINDS = ("sources", "unlocks", "locations", "events", "objectives", "actions")


def leaves(node: Any) -> list[str]:
    if isinstance(node, str):
        return [node]
    return [x for group in node.values() for child in group for x in leaves(child)]


def cycles(links: dict[str, list[str]]) -> list[list[str]]:
    """Un chemin par cycle rencontré."""
    out: list[list[str]] = []
    done: set[str] = set()

    def visit(x: str, path: list[str]) -> None:
        if x in path:
            out.append([*path[path.index(x):], x])
        elif x not in done:
            for y in links.get(x, []):
                visit(y, [*path, x])
            done.add(x)
    for x in links:
        visit(x, [])
    return out


def check(pack: dict[str, Any], texts: dict[str, dict[str, str]], api: dict[int, dict], waypoints: set[int],
          quests: set[int] = frozenset()) -> list[str]:
    e: list[str] = []

    def ref(kind: str, key: str, where: str) -> None:
        if key not in pack.get(kind, {}):
            e.append(f"{where} : {kind}/{key} inconnu")

    served = {c["objective"] for a in pack["actions"].values() for c in a["contributes"]}
    for oid, o in pack["objectives"].items():
        real = api.get(o["api"])
        if real is None:
            e.append(f"{oid} : ID absent de l'API")
            continue
        if real["name"] != o["name"]:
            e.append(f"{oid} : nom différent de l'API")
        if [t["count"] for t in real["tiers"]] != o["tiers"]:
            e.append(f"{oid} : paliers différents de l'API")
        ref("validations", o["validation"], oid)
        members = o.get("members", [])
        for m in members:
            ref("objectives", m, oid)
        if len(set(members)) != len(members):
            e.append(f"{oid} : membre en double")
        if members and max(o["tiers"]) > len(members):
            e.append(f"{oid} : palier supérieur au nombre de membres")
        if bool(members) != ("completion" in o):
            e.append(f"{oid} : completion obligatoire si et seulement si members")
        if not members and oid not in served:
            e.append(f"{oid} : aucune action n'y contribue")
        if bits := real.get("bits"):  # D50
            got = {c["element"]["index"] for a in pack["actions"].values() for c in a["contributes"]
                   if c["objective"] == oid and "element" in c}
            if got != set(range(len(bits))):
                e.append(f"{oid} : éléments mal couverts")
            for a in pack["actions"].values():
                for c in a["contributes"]:
                    if c["objective"] != oid:
                        continue
                    el = c.get("element")
                    if el is None:
                        e.append(f"{oid} : élément non précisé")
                    elif el["index"] < len(bits) and (el.get("item"), el.get("text")) != (bits[el["index"]].get("id"), bits[el["index"]].get("text")):
                        e.append(f"{oid} : élément {el['index']} différent de l'API")
    for aid, a in pack["actions"].items():
        repeat = a["repeat"]
        if repeat["limit"] not in ("UNIQUE", "UNLIMITED", "LIMITED"):
            e.append(f"{aid} : répétition invalide")
        if repeat["limit"] == "LIMITED" and not {"count", "period", "reset", "scope"} <= set(repeat):  # R08
            e.append(f"{aid} : limite périodique incomplète")
        for c in a["contributes"]:
            ref("objectives", c["objective"], aid)
        for leaf in leaves(a["conditions"]):
            kind, key = leaf.split(":", 1)
            ref(kind + "s", key, aid)
        for kind in ("location", "event"):
            if kind in a:
                ref(kind + "s", a[kind], aid)
        if "quest" in a and a["quest"] not in quests:
            e.append(f"{aid} : étape d'histoire {a['quest']} absente de l'API")
        for u in a.get("unlocks", []):
            ref("unlocks", u["unlock"], aid)
            if not u.get("sources"):  # R17
                e.append(f"{aid} : déblocage sans source")
            for s in u.get("sources", []):
                ref("sources", s, aid)
        if not a["sources"]:
            e.append(f"{aid} : sans source")
    for kind in ("actions", "unlocks", "locations", "events"):
        for key, v in pack[kind].items():
            for s in v.get("sources", []):
                ref("sources", s, f"{kind}/{key}")
    for key, v in pack["unlocks"].items():
        if "group" in v:
            ref("unlocks", v["group"], f"unlocks/{key}")
    for key, v in pack["events"].items():
        ref("locations", v["location"], f"events/{key}")
        if (v["availability"] == "RECURRING") != ("cycle" in v):  # D32
            e.append(f"events/{key} : cycle obligatoire si et seulement si RECURRING")
    for key, v in pack["locations"].items():
        for w in set(v["waypoints"]) - waypoints:
            e.append(f"{key} : waypoint {w} absent de l'API")

    def visit(x: str, path: list[str]) -> None:
        if x in path:
            e.append("cycle : " + " → ".join([*path, x]))
            return
        for y in pack["objectives"].get(x, {}).get("members", []):
            visit(y, [*path, x])
    for x in pack["objectives"]:
        visit(x, [])

    # Prérequis (R12) : accès exigé → actions qui l'ouvrent ; objectif exigé → ses membres et les actions qui y mènent.
    links: dict[str, list[str]] = {f"action:{i}": leaves(a["conditions"]) for i, a in pack["actions"].items()}
    links |= {f"objective:{i}": [f"objective:{m}" for m in o.get("members", [])] for i, o in pack["objectives"].items()}
    for i, a in pack["actions"].items():
        for target in [f"unlock:{u['unlock']}" for u in a.get("unlocks", [])] + sorted({f"objective:{c['objective']}" for c in a["contributes"]}):
            links.setdefault(target, []).append(f"action:{i}")
    e += [f"cycle de prérequis : {' → '.join(c)}" for c in cycles(links)]

    want = {f"{k}.{i}.title" for k in ("unlocks", "events", "actions") for i in pack[k]}
    want |= {f"events.{i}.trigger" for i, v in pack["events"].items() if v["availability"] == "VARIABLE"}
    for lang in pack["pack"]["languages"]:  # D43
        got = {k for k, v in texts.get(lang, {}).items() if v.strip()}
        e += [f"{lang} : manque {k}" for k in want - got]
        e += [f"{lang} : inutile {k}" for k in set(texts.get(lang, {})) - want]
        e += [f"{lang} : double espace dans {k}" for k in got if "  " in texts[lang][k].replace("\xa0", " ")]
    return sorted(set(e))
