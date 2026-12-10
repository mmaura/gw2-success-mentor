"""Base commune de tous les succès : python3 -m progression_builder.base [--refresh] [--offline]

Réunit les wrappers sans rien interpréter. Écrit `build/base/achievements.json` et `build/base/COVERAGE.md`.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

from . import wikitext
from .sources import SourceError, Sources
from .wrappers.achievements import Achievements
from .wrappers.wiki_achievements import WikiAchievements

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


def wiki_part(i: int, wiki: WikiAchievements, by_name: dict[str, list[int]], known: set[int]) -> dict[str, Any] | None:
    """Ce que le wiki ajoute à un succès."""
    row = wiki.rows.get(i)
    if row is None:
        return None
    out: dict[str, Any] = {"name": row.get("name", ""), "pages": wiki.pages[i]}
    if page := wikitext.plain_link(row.get("page", "")):
        out["article"] = page
    return out | wiki.objectives(i, by_name, known)


def build(src: Sources) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    ach, wiki = Achievements(src), WikiAchievements(src)
    api = {l: ach.all(l) for l in LANGS}
    category = {i: c for c in ach.categories.values() for i in ach.listing(c["id"])}
    group = {c: g for g in ach.groups for c in g["categories"]}
    by_name: dict[str, list[int]] = {}
    for a in api["en"].values():
        by_name.setdefault(a["name"], []).append(a["id"])
    records = []
    for i in ach.ids:
        c = category.get(i)
        rec = record(i, api, c, group.get(c["id"]) if c else None)
        if extra := wiki_part(i, wiki, by_name, set(ach.ids)):
            rec["wiki"] = extra
        records.append(rec)
    extras = {"names": {c["id"]: c["name"] for c in ach.categories.values()}, "unreadable": wiki.unreadable,
              "unknown": sorted(set(wiki.rows) - set(ach.ids))}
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
             f"- Succès dans l'API : {len(records)}, dont {len(shown)} visibles dans une catégorie du jeu",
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
    lines += [f"### Lignes wiki illisibles : {sum(extras['unreadable'].values())}", *(f"- {t} : {n}" for t, n in sorted(extras["unreadable"].items())), "",
              f"### Lignes wiki d'ID absent de l'API : {len(extras['unknown'])}", "- " + ", ".join(map(str, extras["unknown"])), ""]
    return "\n".join(lines)


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(prog="progression_builder.base")
    parser.add_argument("--cache", type=Path, default=ROOT / "samples/builder")
    parser.add_argument("--out", type=Path, default=ROOT / "build/base")
    parser.add_argument("--refresh", action="store_true")
    parser.add_argument("--offline", action="store_true")
    args = parser.parse_args(argv)
    try:
        records, extras = build(Sources(args.cache, args.refresh, args.offline))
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
