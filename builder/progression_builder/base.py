"""Base commune de tous les succès : python3 -m progression_builder.base [--max-age JOURS] [--offline]

Réunit les wrappers sans rien interpréter. Écrit `build/base/achievements.json` et `build/base/COVERAGE.md`.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any

from . import wikitext
from .sources import SourceError, Sources
from .wrappers.achievements import Achievements
from .wrappers import wiki_tables
from .wrappers.names import Names
from .wrappers.places import Places
from .wrappers.stories import plain
from .wrappers.wiki_achievements import WikiAchievements
from .wrappers.wiki_pages import WikiPages

ROOT = Path(__file__).resolve().parents[2]
LANGS = ("fr", "en")
TEXTS = ("name", "requirement", "description", "locked_text")
COPIED = ("type", "flags", "tiers", "prerequisites", "rewards", "point_cap")


def record(i: int, api: dict[str, dict[int, dict]], category: dict | None, group: dict | None) -> dict[str, Any]:
    """Un succès tel que l'API le donne, dans chaque langue."""
    en = api["en"][i]
    out: dict[str, Any] = {"id": i}
    for k in TEXTS:
        if any(api[l][i].get(k) for l in LANGS):
            out[k] = {l: api[l][i].get(k, "") for l in LANGS}
    out |= {k: en[k] for k in COPIED if en.get(k)}
    if en.get("bits"):
        out["elements"] = []
        for n, b in enumerate(en["bits"]):
            element = {"index": n, **b}
            if "text" in b:
                element["text"] = {l: api[l][i]["bits"][n].get("text", "") for l in LANGS}
            out["elements"].append(element)
    if category:
        out["category"] = category["id"]
    if group:
        out["group"] = group["id"]
    return out


def wiki_tiers(text: str) -> list[dict[str, int]]:
    """Paliers d'une ligne du wiki, « libellé;points » par ligne : quantité = premier nombre du libellé, 1 sans nombre."""
    tiers = []
    for line in text.splitlines():
        label, _, points = line.rpartition(";")
        if not label.strip() or not points.strip().isdigit():
            return []
        number = re.search(r"\d[\d,]*", label)
        tiers.append({"count": int(number.group().replace(",", "")) if number else 1, "points": int(points)})
    return tiers


def wiki_record(i: int, row: dict[str, str], category: dict | None, group: dict | None) -> dict[str, Any] | None:
    """Succès que seul le wiki décrit (D80) : nom anglais, paliers et points de sa ligne ; sans paliers lisibles, rien."""
    tiers = wiki_tiers(row.get("tiers", ""))
    if not tiers or not row.get("name"):
        return None
    out: dict[str, Any] = {"id": i, "source": "wiki", "name": {"fr": "", "en": wikitext.plain_text(row["name"])}, "flags": [], "tiers": tiers}
    if row.get("description"):
        out["requirement"] = {"fr": "", "en": wikitext.plain_text(row["description"])}
    if category:
        out["category"] = category["id"]
    if group:
        out["group"] = group["id"]
    return out


def wiki_part(i: int, wiki: WikiAchievements, by_name: dict[str, list[int]], known: set[int]) -> dict[str, Any] | None:
    """Ce que le wiki ajoute à un succès."""
    row = wiki.rows.get(i)
    if row is None:
        return None
    out: dict[str, Any] = {"name": row.get("name", ""), "pages": wiki.pages[i]}
    if page := wikitext.plain_link(row.get("page", "")):
        out["article"] = page
    return out | wiki.objectives(i, by_name, known)


def mentions(text: str, row: dict[str, Any]) -> bool:
    """Le texte de l'API cite-t-il un lieu ou une page de la ligne wiki ?"""
    names = [row["label"], *row.get("columns", {}).values(), *row.get("links", [])]
    return any(len(n) > 4 and n.lower() in text.lower() for n in names)


def match_rows(texts: list[str], rows: list[dict[str, Any]], order: list[int]) -> dict[int, tuple[int, str]]:
    """Élément de l'API vers ligne du wiki, et preuve : « name » ou « position ».

    Par nom d'abord (libellé, sinon indice) ; un nom ambigu est écarté. Par position ensuite (`order` : élément
    attendu pour chaque ligne), si le nombre de lignes est le même et que l'ordre est confirmé : aucun nom ne le
    contredit, et les quatre cinquièmes des lignes le confirment par leur nom ou par un lieu ou une page cités.
    """
    keys = [{plain(re.sub(r" \([^()]*\)$", "", r["label"])), plain(r["label"]), plain(r.get("hint", ""))} - {""} for r in rows]
    labels = [plain(t) for t in texts]
    out: dict[int, tuple[int, str]] = {}
    for n, label in enumerate(labels):
        found = [k for k, names in enumerate(keys) if label in names]
        if label and len(found) == 1 and labels.count(label) == 1:
            out[n] = (found[0], "name")
    if rows and len(rows) == len(labels):
        expected = order if sorted(order) == list(range(len(rows))) else list(range(len(rows)))
        confirmed = sum(n in out or mentions(texts[n], rows[k]) for k, n in enumerate(expected))
        if all(expected[k] == n for n, (k, _) in out.items()) and confirmed * 5 >= len(rows) * 4:
            for k, n in enumerate(expected):
                out.setdefault(n, (k, "position"))
    return out


def attach_elements(rec: dict[str, Any], rows: list[dict[str, Any]], order: list[int], places: Places) -> None:
    """Ajoute à chaque élément de l'API les faits de sa ligne wiki."""
    texts = [(e.get("name") or e.get("text") or {}).get("en", "") for e in rec["elements"]]
    for n, (k, proof) in match_rows(texts, rows, order).items():
        row = {x: v for x, v in rows[k].items() if x not in ("label", "hint")}
        for key, kind in (("waypoints", "waypoint"), ("points", "point")):
            if key in row:
                row[key] = [places.describe(kind, name) for name in row[key]]
        rec["elements"][n]["wiki"] = {"match": proof, **({"label": rows[k]["label"]} if proof == "position" else {}), **row}


def build(src: Sources) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    ach, wiki = Achievements(src), WikiAchievements(src)
    api = {l: ach.all(l) for l in LANGS}
    category = {i: c for c in ach.categories.values() for i in ach.listing(c["id"])}
    group = {c: g for g in ach.groups for c in g["categories"]}
    by_name: dict[str, list[int]] = {}
    for a in api["en"].values():
        by_name.setdefault(a["name"], []).append(a["id"])
    # Hors liste de l'API (quotidiens d'un autre jour) : catégorie dont le nom est une page du wiki où figure le succès (D80).
    named = {c["name"]: c for c in ach.categories.values()}
    records = []
    for i in ach.ids:
        c = category.get(i) or next((named[p] for p in wiki.pages.get(i, []) if p in named), None)
        rec = record(i, api, c, group.get(c["id"]) if c else None)
        if extra := wiki_part(i, wiki, by_name, set(ach.ids)):
            rec["wiki"] = extra
        records.append(rec)
    for i in sorted(set(wiki.rows) - set(ach.ids)):
        c = next((named[p] for p in wiki.pages[i] if p in named), None)
        if rec := wiki_record(i, wiki.rows[i], c, group.get(c["id"]) if c else None):
            rec["wiki"] = wiki_part(i, wiki, by_name, set(ach.ids))
            records.append(rec)
    pages, places = WikiPages(src), Places(src)
    articles = {r["id"]: r["wiki"]["article"] for r in records if r.get("wiki", {}).get("article")}
    pages.load([a.split("#")[0] for a in articles.values()])
    wanted: dict[str, set[int]] = {"Item": set(), "Skin": set(), "Minipet": set()}
    for rec in records:
        for e in rec.get("elements", []):
            if e.get("type") in wanted:
                wanted[e["type"]].add(e["id"])
    names = Names(src, LANGS, wanted)
    for rec in records:
        for e in rec.get("elements", []):
            if e.get("type") in wanted and (name := names.get(e["type"], e["id"])):
                e["name"] = name
        if article := articles.get(rec["id"]):
            if card := pages.card(article):
                rec["wiki"]["card"] = card
            rows = wiki_tables.rows(pages.text(article))
            if rows and "elements" in rec:
                attach_elements(rec, rows, [int(x) for x in re.findall(r"\d+", wiki.rows[rec["id"]].get("custombits", ""))], places)
            elif rows:
                rec["wiki"]["rows"] = [{k: v for k, v in x.items() if k != "hint"} for x in rows]
    extras = {"names": {c["id"]: c["name"] for c in ach.categories.values()}, "unreadable": wiki.unreadable, "missing": names.missing,
              "unknown": sorted(set(wiki.rows) - {r["id"] for r in records})}
    return records, extras


def coverage(records: list[dict[str, Any]], extras: dict[str, Any]) -> str:
    shown = [r for r in records if "category" in r]
    bare = [r for r in shown if "wiki" not in r]
    renamed = [r for r in shown if "wiki" in r and r["wiki"]["name"] != r["name"]["en"]]
    metas = [r for r in shown if r.get("wiki", {}).get("members") or r.get("wiki", {}).get("unresolved")]
    listed = [r for r in shown if r.get("wiki", {}).get("steps") and r not in metas]
    mixed = [r for r in metas if r["wiki"].get("steps")]
    repaired = [r for r in metas if "repaired" in r["wiki"]]
    lost = [r for r in metas if "unresolved" in r["wiki"]]
    short = [r for r in metas if r["tiers"][-1]["count"] > len(r["wiki"].get("members", []))]
    flagged = [r for r in shown if "CategoryDisplay" in r["flags"] and r not in metas]
    lines = ["# Couverture de la base (généré)", "",
             f"- Succès : {len(records)}, dont {sum(r.get('source') == 'wiki' for r in records)} décrits par le seul wiki et {len(shown)} rangés dans une catégorie",
             f"- Visibles avec une ligne wiki : {len(shown) - len(bare)}",
             f"- Visibles avec un article wiki dédié : {sum('article' in r.get('wiki', {}) for r in shown)}",
             f"- Visibles aux éléments détaillés (collections, listes) : {sum('elements' in r for r in shown)}",
             f"- Métas dont le wiki donne la composition : {len(metas)}",
             f"- Succès dont le wiki liste les étapes (lieux, événements) : {len(listed)}", "", "## Non lu", ""]

    def section(title: str, items: list[dict[str, Any]], detail: Any = None) -> None:
        lines.append(f"### {title} : {len(items)}")
        for r in items:
            lines.append(f"- {r['id']} {r['name']['en']}" + (f" — {detail(r)}" if detail else ""))
        lines.append("")
    section("Sans ligne wiki", bare, lambda r: extras["names"][r["category"]].replace("\n", " "))
    section("Nom différent entre API et wiki", renamed, lambda r: r["wiki"]["name"].replace("\n", " "))
    section("Méta annoncé par l'API, sans composition sur le wiki", flagged)
    section("Méta aux liens non résolus", lost, lambda r: ", ".join(r["wiki"]["unresolved"]))
    section("Méta dont le palier dépasse la composition lue", short, lambda r: f"{r['tiers'][-1]['count']} > {len(r['wiki'].get('members', []))}")
    section("Méta à l'ID réparé par le nom", repaired, lambda r: ", ".join(f"{a} → {b}" for a, b in r["wiki"]["repaired"]))
    section("Méta mêlant sous-succès et autres liens", mixed, lambda r: ", ".join(r["wiki"]["steps"]))
    elements = [(r, e) for r in shown for e in r.get("elements", [])]
    located = [1 for _, e in elements if {"columns", "waypoints", "points"} & set(e.get("wiki", {}))]
    detailed = [r for r in shown if "elements" in r]
    lines[7:7] = [f"- Éléments : {len(elements)}, dont {sum('wiki' in e for _, e in elements)} rapprochés d'une ligne wiki (dont {sum(e.get('wiki', {}).get('match') == 'position' for _, e in elements)} par position) et {len(located)} localisés",
                  f"- Succès visibles avec une fiche de lieu, d'événement ou d'objet : {sum('card' in r.get('wiki', {}) for r in shown)}, "
                  f"dont {sum('coordinates' in r.get('wiki', {}).get('card', {}) for r in shown)} avec coordonnées"]
    section("Éléments sans aucune ligne wiki rapprochée", [r for r in detailed if not any("wiki" in e for e in r["elements"])])
    section("Éléments en partie rapprochés", [r for r in detailed if 0 < sum("wiki" in e for e in r["elements"]) < len(r["elements"])],
            lambda r: f"{sum('wiki' in e for e in r['elements'])} / {len(r['elements'])}")
    lost_points = sorted({w["name"] for _, e in elements for k in ("waypoints", "points") for w in e.get("wiki", {}).get(k, []) if "id" not in w})
    lines += [f"### Lieux cités sans identifiant unique : {len(lost_points)}", "- " + ", ".join(lost_points), "",
              f"### Objets absents de l'API : {sum(map(len, extras['missing'].values()))}", *(f"- {k} : {', '.join(map(str, v))}" for k, v in extras["missing"].items() if v), ""]
    lines += [f"### Lignes wiki illisibles : {sum(extras['unreadable'].values())}", *(f"- {t} : {n}" for t, n in sorted(extras["unreadable"].items())), "",
              f"### Lignes wiki d'ID absent de l'API, sans paliers lisibles : {len(extras['unknown'])}", "- " + ", ".join(map(str, extras["unknown"])), ""]
    return "\n".join(lines)


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(prog="progression_builder.base")
    parser.add_argument("--cache", type=Path, default=ROOT / "samples/builder")
    parser.add_argument("--out", type=Path, default=ROOT / "build/base")
    parser.add_argument("--max-age", type=int, help="revérifier les données plus vieilles que ce nombre de jours")
    parser.add_argument("--budget", type=int, default=200, help="nombre maximal de requêtes")
    parser.add_argument("--offline", action="store_true")
    args = parser.parse_args(argv)
    try:
        records, extras = build(Sources(args.cache, args.max_age, args.offline, args.budget))
    except SourceError as error:
        print(f"échec : {error}", file=sys.stderr)
        return 1
    args.out.mkdir(parents=True, exist_ok=True)
    (args.out / "achievements.json").write_text(json.dumps(records, ensure_ascii=False, separators=(",", ":")) + "\n")
    report = coverage(records, extras)
    (args.out / "COVERAGE.md").write_text(report)
    print(report.split("## Non lu")[0].strip())
    print(*(x[4:] for x in report.splitlines() if x.startswith("### ")), sep="\n")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
