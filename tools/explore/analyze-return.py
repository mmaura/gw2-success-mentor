#!/usr/bin/env python3
"""Exploration : croise les pages wiki « Return to … » avec l'API (définitions) et le compte (progression).

Outil jetable (D19), bibliothèque standard uniquement.
Entrées : samples/wiki/Return_to_*.json, samples/public/achievements.json, samples/account/achievements.json
Sortie   : samples/analysis/return-achievements.json (une ligne par succès) et résumé sur la sortie standard.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SAMPLES = ROOT / "samples"

# Mots-clés de classement du texte des succès (heuristique d'exploration, pas une donnée validée).
KINDS: list[tuple[str, re.Pattern[str]]] = [
    ("story", re.compile(r"(story )?mission .* in living world|story (mission|step|instance)", re.I)),
    ("strike", re.compile(r"raid encounter|strike", re.I)),
    ("dragon_response", re.compile(r"dragon response mission", re.I)),
    ("hearts_bounties_adventures", re.compile(r"renown hearts?|bount(y|ies)|adventures?|race", re.I)),
    ("jumping_puzzle", re.compile(r"jumping puzzle|reach the top|climb|get to the top|navigate", re.I)),
    ("treasure", re.compile(r"chests?|stash|cache", re.I)),
    ("gathering", re.compile(r"\b(harvest|log wood|mine ore|gather)", re.I)),
    ("events", re.compile(r"\bevents?\b", re.I)),
    ("champions", re.compile(r"champion", re.I)),
    ("boss_or_meta", re.compile(r"meta|battle of|claim victory|legendary|siege|successful|slay|defeat the|kill", re.I)),
    ("collection", re.compile(r"collect|find|discover|locate|obtain|acquire", re.I)),
    ("time_gated", re.compile(r"daily|weekly|each day|per day|once a day|reset", re.I)),
]

ROW = re.compile(r"\{\{Achievement table row(.*?)\n\}\}", re.S | re.I)  # casse variable sur le wiki
FIELD = re.compile(r"^\|\s*([\w ]+?)\s*=\s*(.*?)(?=^\||\Z)", re.S | re.M)
LINK = re.compile(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]")


def clean(text: str) -> str:
    text = LINK.sub(r"\1", text)
    text = re.sub(r"\{\{[^{}]*\}\}", "", text)
    return " ".join(text.split())


def parse_rows(wikitext: str) -> list[dict[str, str]]:
    rows = []
    for block in ROW.findall(wikitext):
        fields = {k.strip(): v.strip() for k, v in FIELD.findall(block.strip())}
        if "id" in fields:
            rows.append(fields)
    return rows


def classify(text: str) -> list[str]:
    return [name for name, pattern in KINDS if pattern.search(text)]


def main() -> int:
    api = {a["id"]: a for a in json.loads((SAMPLES / "public/achievements.json").read_text())}
    account = {a["id"]: a for a in json.loads((SAMPLES / "account/achievements.json").read_text())}
    out: list[dict] = []
    seen: set[str] = set()
    for page in sorted((SAMPLES / "wiki").glob("Return_to_*.json")):
        parsed = json.loads(page.read_text())["parse"]
        # Plusieurs titres peuvent rediriger vers la même page (constaté : Return to Dragonfall).
        if parsed["title"] in seen:
            continue
        seen.add(parsed["title"])
        for row in parse_rows(parsed["wikitext"]):
            try:
                aid = int(row["id"])
            except ValueError:
                print(f"id non numérique ignoré : {row['id']!r} ({parsed['title']})", file=sys.stderr)
                continue
            definition = api.get(aid)
            progress = account.get(aid)
            description = clean(row.get("description", ""))
            out.append({
                "page": parsed["title"],
                "id": aid,
                "name": row.get("name", ""),
                "wiki_type": row.get("type", ""),
                "description": description,
                "kinds": classify(description),
                "in_api": definition is not None,
                "api_name_matches": definition is not None and definition["name"] == row.get("name"),
                "flags": definition["flags"] if definition else None,
                "tiers": [t["count"] for t in definition["tiers"]] if definition else None,
                "prerequisites": definition.get("prerequisites") if definition else None,
                "account": None if progress is None else {k: progress.get(k) for k in ("current", "max", "done")},
            })
    dest = SAMPLES / "analysis/return-achievements.json"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(json.dumps(out, indent=1, ensure_ascii=False))

    metas = [r for r in out if r["wiki_type"] == "meta"]
    subs = [r for r in out if r["wiki_type"] != "meta"]
    kinds: dict[str, int] = {}
    for r in subs:
        for k in r["kinds"] or ["unclassified"]:
            kinds[k] = kinds.get(k, 0) + 1
    print(f"pages {len({r['page'] for r in out})} · métas {len(metas)} · sous-succès {len(subs)}")
    print("absents de l'API :", [r["id"] for r in out if not r["in_api"]])
    print("nom wiki ≠ API   :", [(r["id"], r["name"]) for r in out if r["in_api"] and not r["api_name_matches"]])
    print("drapeaux non Permanent :", sorted({f for r in out for f in (r["flags"] or []) if f != "Permanent"}))
    print("avec prérequis API :", [(r["id"], r["prerequisites"]) for r in out if r["prerequisites"]])
    print("types (sous-succès) :", dict(sorted(kinds.items(), key=lambda x: -x[1])))
    done = sum(1 for r in metas if r["account"] and r["account"]["done"])
    print(f"métas achevés sur le compte : {done}/{len(metas)}")
    print(f"→ {dest}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
