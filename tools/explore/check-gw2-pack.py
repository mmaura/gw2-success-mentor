#!/usr/bin/env python3
"""Contrôle jetable (D19) d'un pack réel, en attendant le Data Builder (phase 3).

Usage : python3 -I check-gw2-pack.py DOSSIER_PACK
Entrées : samples/public/{achievements,map-<id>}.json, samples/wiki/Return_to_*.json
"""
from __future__ import annotations
import importlib.util, json, re, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
SAMPLES = HERE.parents[1] / "samples"
spec = importlib.util.spec_from_file_location("essai", HERE / "pack-essai/check-pack.py")
essai = importlib.util.module_from_spec(spec)
spec.loader.exec_module(essai)

ROW = re.compile(r"\{\{Achievement table row(.*?)\n\}\}", re.S | re.I)
KINDS = ("sources", "unlocks", "locations", "events", "objectives", "actions")


def load(path: Path):
    return json.loads(path.read_text(), object_pairs_hook=essai.unique)


def openings(cycle) -> list[str]:
    """Débuts d'ouverture sur une journée UTC : lead depuis 00:00, puis pattern jusqu'à 24:00."""
    out, t, n, seq = [], 0, 0, list(cycle["lead"])
    while t < 1440:
        x = seq[n] if n < len(seq) else cycle["pattern"][(n - len(seq)) % len(cycle["pattern"])]
        if x["open"]:
            out.append(f"{t // 60:02}:{t % 60:02}")
        t += x["minutes"]; n += 1
    return out


def main(folder: str) -> int:
    root = Path(folder)
    p = load(root / "pack.json")
    for kind in KINDS:
        p.setdefault(kind, {})
    errors: list[str] = []
    for f in sorted((root / "objectives").glob("*.json")):
        for kind, items in load(f).items():
            if kind not in KINDS:
                errors.append(f"{f.name} : section {kind} inconnue"); continue
            errors += [f"{f.name} : {kind}/{k} en double" for k in items if k in p[kind]]
            p[kind].update(items)
    api = {a["id"]: a for a in json.loads((SAMPLES / "public/achievements.json").read_text())}
    waypoints: set[int] = set()
    for m in {l["map"] for l in p["locations"].values()}:
        points = json.loads((SAMPLES / f"public/map-{m}.json").read_text())["points_of_interest"].values()
        waypoints |= {x["id"] for x in points if x["type"] == "waypoint"}
    errors += essai.check(p, api, waypoints)
    texts = {l: load(root / f"texts/{l}.json") for l in p["pack"]["languages"]}
    errors += essai.check_texts(p, texts)
    for kind in ("unlocks", "locations", "events"):
        for key, v in p[kind].items():
            errors += [f"{kind}/{key} : source {s} inconnue" for s in v.get("sources", []) if s not in p["sources"]]
    for key, v in p["events"].items():
        if v["location"] not in p["locations"]:
            errors.append(f"events/{key} : lieu inconnu")
    # D35 : composition identique sur le wiki (liens de la ligne du méta, ou collection de récompenses).
    wiki: dict[int, set[int]] = {}
    by_name: dict[str, list[int]] = {}
    for a in api.values():
        by_name.setdefault(a["name"], []).append(a["id"])
    for f in (SAMPLES / "wiki").glob("*.json"):
        page = json.loads(f.read_text()).get("parse", {})
        text = page.get("wikitext", "")
        for block in ROW.findall(text):
            links = {int(x) for x in re.findall(r"#achievement(\d+)", block)}
            if links and (m := re.search(r"^\|\s*id\s*=\s*(\d+)", block, re.M)):
                wiki[int(m[1])] = links
        names = re.findall(r"reward for \{\{achievement icon\|page=([^}|]+)", text)
        owner = by_name.get(page.get("title", ""), [])
        ids = [by_name.get(n.removesuffix(" (achievement)"), []) for n in names]
        if ids and len(owner) == 1 and all(len(x) == 1 for x in ids):
            wiki[owner[0]] = {x[0] for x in ids}
    # D50 : un succès aux éléments décrits par l'API est couvert élément par élément.
    for oid, o in p["objectives"].items():
        bits = api.get(o["api"], {}).get("bits", [])
        found = set()
        for aid, act in p["actions"].items():
            for c in act["contributes"]:
                if c["objective"] != oid:
                    continue
                el = c.get("element")
                if el is None:
                    errors += [f"{aid} : élément de {oid} non précisé"] if bits else []
                elif not 0 <= el["index"] < len(bits):
                    errors.append(f"{aid} : élément {el['index']} absent de {oid}")
                elif (el.get("item"), el.get("text")) != (bits[el["index"]].get("id"), bits[el["index"]].get("text")):
                    errors.append(f"{aid} : élément {el['index']} de {oid} différent de l'API")
                else:
                    found.add(el["index"])
        errors += [f"{oid} : élément {k} sans action" for k in sorted(set(range(len(bits))) - found)]
    # R08 : une limite périodique précise nombre, période, heure (UTC, D44) et portée.
    for aid, act in p["actions"].items():
        if act["repeat"]["limit"] == "LIMITED" and not {"count", "period", "reset", "scope"} <= set(act["repeat"]):
            errors.append(f"{aid} : limite périodique incomplète")
    # D32 : règle cyclique.
    for key, v in p["events"].items():
        if (v["availability"] == "RECURRING") != ("cycle" in v):
            errors.append(f"events/{key} : cycle obligatoire si et seulement si RECURRING")
        elif "cycle" in v:
            c = v["cycle"]
            if not c["pattern"] or any(x["minutes"] <= 0 for x in c["lead"] + c["pattern"]):
                errors.append(f"events/{key} : cycle invalide")
            else:
                print(f"{key} : ouvertures UTC", *openings(c))
    for oid, o in p["objectives"].items():
        if "members" in o:
            mine = {p["objectives"][m]["api"] for m in o["members"] if m in p["objectives"]}
            if wiki.get(o["api"]) != mine:
                errors.append(f"{oid} : composition différente du wiki")
    print(*sorted(set(errors)), sep="\n")
    print(f"{len(p['objectives'])} objectifs, {len(p['actions'])} actions, {len(set(errors))} erreur(s)")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
