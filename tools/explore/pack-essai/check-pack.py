#!/usr/bin/env python3
"""Essai jetable (D19) : un pack peut-il exprimer Return to Dragonfall, être validé et évalué ?

Usage : python3 -I check-pack.py PACK ACHIEVEMENTS_API MAP_API
Vérifie le pack, l'évalue sur des états simulés, puis sur des packs volontairement abîmés.
"""
from __future__ import annotations
import copy, json, sys
from pathlib import Path

LIMITS = {"UNIQUE", "UNLIMITED", "LIMITED"}


def unique(pairs):
    keys = [k for k, _ in pairs]
    dup = {k for k in keys if keys.count(k) > 1}
    if dup:
        raise ValueError(f"clés en double : {dup}")
    return dict(pairs)


def leaves(node):
    if isinstance(node, str):
        return [node]
    return [x for child in node.get("all") or node.get("any") or node.get("of") for x in leaves(child)]


def check(p, api, waypoints) -> list[str]:
    e: list[str] = []
    ref = lambda kind, key, where: None if key in p[kind] else e.append(f"{where} : {kind}/{key} inconnu")
    for oid, o in p["objectives"].items():
        d = api.get(o["api"])
        if d is None:
            e.append(f"{oid} : ID absent de l'API"); continue
        if d["name"] != o["name"]:
            e.append(f"{oid} : nom différent de l'API")
        if [t["count"] for t in d["tiers"]] != o["tiers"]:
            e.append(f"{oid} : paliers différents de l'API")
        m = o.get("members", [])
        if len(set(m)) != len(m):
            e.append(f"{oid} : membre en double")
        if m and max(o["tiers"]) > len(m):
            e.append(f"{oid} : palier supérieur au nombre de membres")
        if bool(m) != ("completion" in o):
            e.append(f"{oid} : completion obligatoire si et seulement si members")
        for x in m:
            ref("objectives", x, oid)
        if not m and not any(c["objective"] == oid for a in p["actions"].values() for c in a["contributes"]):
            e.append(f"{oid} : aucune action n'y contribue")
    for aid, a in p["actions"].items():
        if a["repeat"]["limit"] not in LIMITS:
            e.append(f"{aid} : répétition invalide")
        for c in a["contributes"]:
            ref("objectives", c["objective"], aid)
        for leaf in leaves(a["conditions"]):
            kind, key = leaf.split(":", 1)
            ref(kind + "s", key, aid)
        if "location" in a:
            ref("locations", a["location"], aid)
        if "event" in a:
            ref("events", a["event"], aid)
        if not a["sources"]:
            e.append(f"{aid} : sans source")
        for s in a["sources"]:
            ref("sources", s, aid)
    for lid, l in p["locations"].items():
        for w in set(l["waypoints"]) - waypoints:
            e.append(f"{lid} : waypoint {w} absent de l'API")

    def visit(x, path):
        if x in path:
            e.append("cycle : " + " → ".join(path[path.index(x):] + [x])); return
        for y in p["objectives"].get(x, {}).get("members", []):
            visit(y, path + [x])
    for x in p["objectives"]:
        visit(x, [])
    return sorted(set(e))


def check_texts(p, texts) -> list[str]:
    """Toute langue déclarée a exactement les textes attendus, non vides ; aucun texte dans les données (D43)."""
    e: list[str] = []
    langs = p["pack"]["languages"]
    if p["pack"]["defaultLanguage"] not in langs:
        e.append("langue par défaut non déclarée")
    want = {f"{k}.{i}.title" for k in ("unlocks", "events", "actions") for i in p[k]}
    want |= {f"events.{i}.trigger" for i, v in p["events"].items() if v["availability"] == "VARIABLE"}
    for k in ("unlocks", "events", "actions"):
        e += [f"{k}.{i} : texte dans les données" for i, v in p[k].items() if {"title", "trigger"} & set(v)]
    for lang in langs:
        got = {k for k, v in texts.get(lang, {}).items() if v.strip()}
        e += [f"{lang} : manque {k}" for k in sorted(want - got)]
        e += [f"{lang} : inutile {k}" for k in sorted(set(texts.get(lang, {})) - want)]
    return e


def tier(p, oid, n, counters) -> str:
    """Évalue un palier. counters[oid] : valeur lue, ou absent = UNKNOWN."""
    o = p["objectives"][oid]
    direct = "UNKNOWN" if counters.get(oid) is None else "TRUE" if counters[oid] >= n else "FALSE"
    if "members" not in o:
        return direct
    vals = [tier(p, m, max(p["objectives"][m]["tiers"]), counters) for m in o["members"]]
    if "CONFLICTING" in vals:
        return "CONFLICTING"
    t, u = vals.count("TRUE"), vals.count("UNKNOWN")
    comp = "TRUE" if t >= n else "FALSE" if t + u < n else "UNKNOWN"
    if "UNKNOWN" in (comp, direct):
        return direct if comp == "UNKNOWN" else comp
    return comp if comp == direct else "CONFLICTING"


def main(pack, ach, mapfile) -> int:
    p = json.loads(Path(pack).read_text(), object_pairs_hook=unique)
    api = {a["id"]: a for a in json.loads(Path(ach).read_text())}
    wps = {x["id"] for x in json.loads(Path(mapfile).read_text())["points_of_interest"].values()}
    fails = 0

    def expect(label, got, want):
        nonlocal fails
        ok = got == want; fails += not ok
        print("ok " if ok else "KO ", label, "" if ok else f"obtenu {got}, attendu {want}")

    texts = {l: json.loads(Path(pack).with_name(f"texts-{l}.json").read_text(), object_pairs_hook=unique)
             for l in p["pack"]["languages"]}
    expect("pack valide", check(p, api, wps), [])
    expect("textes complets", check_texts(p, texts), [])
    M = "ach-5995"; kids = p["objectives"][M]["members"]
    full = {k: max(p["objectives"][k]["tiers"]) for k in kids}
    def run(n, meta): # n enfants achevés, les autres à zéro
        c = {k: (full[k] if i < n else 0) for i, k in enumerate(kids)}
        if meta is not None: c[M] = meta
        return [tier(p, M, t, c) for t in (2, 4, 6, 8)]
    T, F, C, U = "TRUE", "FALSE", "CONFLICTING", "UNKNOWN"
    expect("rien de fait", run(0, 0), [F, F, F, F])
    expect("5 sur 8", run(5, 5), [T, T, F, F])
    expect("8 sur 8", run(8, 8), [T, T, T, T])
    expect("compteur inconnu", run(5, None), [T, T, F, F])
    expect("divergence 5 / 3", run(5, 3), [T, C, F, F])
    expect("enfants inconnus, compteur 4", [tier(p, M, t, {M: 4}) for t in (2, 4, 6, 8)], [T, T, F, F])
    expect("tout inconnu", [tier(p, M, t, {}) for t in (2, 4, 6, 8)], [U] * 4)
    expect("2 achevés, 6 inconnus", [tier(p, M, t, {k: full[k] for k in kids[:2]}) for t in (2, 4, 6, 8)], [T, U, U, U])

    def broken(label, text, edit):
        q = copy.deepcopy(p); edit(q); got = check(q, api, wps)
        expect("rejette : " + label, any(text in g for g in got), True)
    O = "objectives"
    broken("ID inexistant", "absent de l'API", lambda q: q[O]["ach-5921"].update(api=9991))
    broken("nom erroné", "nom différent", lambda q: q[O]["ach-5921"].update(name="X"))
    broken("palier erroné", "paliers différents", lambda q: q[O]["ach-5921"].update(tiers=[14]))
    broken("membre inconnu", "inconnu", lambda q: q[O][M]["members"].append("ach-1"))
    broken("membre en double", "en double", lambda q: q[O][M]["members"].append("ach-5921"))
    broken("trop peu de membres", "supérieur", lambda q: q[O][M]["members"].pop())
    broken("cycle", "cycle", lambda q: q[O]["ach-5921"].update(members=[M], completion="ANY"))
    broken("waypoint inventé", "waypoint", lambda q: q["locations"]["dragonfall"]["waypoints"].append(1))
    broken("condition inconnue", "inconnu", lambda q: q["actions"]["gather-ore"].update(conditions={"all": ["unlock:x"]}))
    broken("objectif sans action", "aucune action", lambda q: q["actions"].pop("gather-ore"))
    broken("sans source", "sans source", lambda q: q["actions"]["gather-ore"].update(sources=[]))
    def badtext(label, text, edit):
        q, t = copy.deepcopy(p), copy.deepcopy(texts); edit(q, t)
        expect("rejette : " + label, any(text in g for g in check_texts(q, t)), True)
    key = "actions.gather-ore.title"
    badtext("traduction manquante", "en : manque", lambda q, t: t["en"].pop(key))
    badtext("traduction vide", "en : manque", lambda q, t: t["en"].update({key: " "}))
    badtext("traduction orpheline", "inutile", lambda q, t: t["fr"].update(x="y"))
    badtext("langue sans textes", "de : manque", lambda q, t: q["pack"]["languages"].append("de"))
    badtext("langue par défaut absente", "par défaut", lambda q, t: q["pack"].update(defaultLanguage="de"))
    badtext("texte dans les données", "dans les données", lambda q, t: q["actions"]["gather-ore"].update(title="x"))
    try:
        json.loads('{"a":1,"a":2}', object_pairs_hook=unique); expect("rejette : clé en double", False, True)
    except ValueError:
        expect("rejette : clé en double", True, True)
    print(f"{fails} échec(s)")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main(*sys.argv[1:4]))
