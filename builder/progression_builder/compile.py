"""Compilation des packs (D41) : python3 -m progression_builder.compile [--offline] [--prices]

Écrit aussi le catalogue de tous les succès (`dist/catalogue/`) et la chambre forte du sorcier (`dist/vault/`).
Réunit manuel et généré, contrôle, ajoute les noms du jeu (D43), écrit `dist/packs/<id>.json` et `dist/manifest.json`.
Toujours tous les packs ; si un pack est en erreur, rien n'est écrit.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from . import activities, base, catalogue, vault
from .__main__ import ROOT, load, load_manual, merge
from .check import check
from .events import Events
from .generate import Output
from .sources import SourceError, Sources
from .wrappers.maps import Maps, waypoints_of

FORMAT = 1


class CompileError(Exception):
    """Pack refusé ; un message par argument."""


def read(root: Path) -> tuple[dict[str, Any], dict[str, dict[str, str]]]:
    """Pack et textes tels qu'ils sont sur le disque."""
    files = {f.name: load(f) for f in sorted((root / "generated").glob("*.json"))}
    pack = merge(load_manual(root), Output(files=files))
    texts = {}
    for lang in pack["pack"]["languages"]:
        made = root / f"generated/texts/{lang}.json"
        texts[lang] = {**(load(made) if made.exists() else {}), **load(root / f"texts/{lang}.json")}
    return pack, texts


def assemble(pack: dict[str, Any], texts: dict[str, dict[str, str]], achievements: dict[str, dict[int, dict]],
             maps: dict[str, dict[int, dict]]) -> dict[str, Any]:
    """Pack complet et autonome. `achievements` et `maps` : langue, puis identifiant, vers la réponse de l'API."""
    languages, default = pack["pack"]["languages"], pack["pack"]["defaultLanguage"]
    used = sorted({x["map"] for x in pack["locations"].values()})
    wanted = {w for x in pack["locations"].values() for w in x["waypoints"]}
    found: dict[str, dict[int, tuple[int, dict]]] = {
        l: {w["id"]: (m, w) for m in used for w in waypoints_of(maps[l][m]) if w["id"] in wanted} for l in languages}
    out = {"format": FORMAT, **{k: v for k, v in pack.items() if k != "format"}}
    out["maps"] = used
    out["waypoints"] = {str(i): {"map": m, "coord": w["coord"], "code": w["chat_link"]} for i, (m, w) in found[default].items()}
    out["texts"], errors = {}, []
    for l in languages:
        names = {f"objectives.{i}.title": achievements[l][o["api"]]["name"] for i, o in pack["objectives"].items()}
        names |= {f"maps.{m}.title": maps[l][m]["name"] for m in used}
        names |= {f"waypoints.{i}.title": found[l][i][1]["name"] if i in found[l] else "" for i in sorted(wanted)}
        errors += [f"{l} : nom absent de l'API pour {k}" for k, v in names.items() if not v.strip()]
        out["texts"][l] = {**texts[l], **names}
    if errors:
        raise CompileError(*errors)
    return out


def encode(data: Any) -> bytes:
    """Toujours identique pour un même contenu : aucune date, clés triées."""
    return json.dumps(data, ensure_ascii=False, separators=(",", ":"), sort_keys=True).encode()


def entry(pack: dict[str, Any], body: bytes) -> dict[str, Any]:
    about = pack["pack"]
    return {**about, "file": f"packs/{about['id']}.json", "bytes": len(body), "sha256": hashlib.sha256(body).hexdigest()}


def compile_pack(root: Path, src: Sources, maps: Maps, pages: dict[str, str]) -> dict[str, Any]:
    pack, texts = read(root)
    about = pack["pack"]
    if about["id"] != root.name:
        raise CompileError(f"identifiant « {about['id']} » différent du dossier « {root.name} »")
    if about["defaultLanguage"] not in about["languages"]:
        raise CompileError("langue par défaut non déclarée")
    ids = [o["api"] for o in pack["objectives"].values()]
    used = sorted({x["map"] for x in pack["locations"].values()})
    if unknown := [m for m in used if m not in maps.by_id]:
        raise CompileError(f"cartes absentes de l'API : {unknown}")
    achievements = {l: src.api_ids("/v2/achievements", ids, l) for l in {*about["languages"], "en"}}
    details = {l: {m: src.map_detail(maps.by_id[m], l) for m in used} for l in about["languages"]}
    if unknown := [m for m in used if details[about["defaultLanguage"]][m] is None]:
        raise CompileError(f"cartes sans détail dans l'API : {unknown}")
    waypoints = {w["id"] for d in details[about["defaultLanguage"]].values() for w in waypoints_of(d)}
    if errors := check(pack, texts, achievements["en"], waypoints, {q["id"] for q in src.api("/v2/quests?ids=all")}):
        raise CompileError(*errors)
    if unnamed := sorted(set(pack["events"]) - set(pages)):
        raise CompileError(f"événements absents de builder/config/events.json : {unnamed}")
    events = Events(src, tuple(about["languages"]))
    for key in pack["events"]:
        for l, named in events.texts(key, pages[key]).items():
            texts[l] |= named
    return assemble(pack, texts, achievements, details)


def write_matches(path: Path, chest: dict[str, Any], titles: dict[str, str], unmatched: dict[str, str]) -> None:
    """Relecture du lot C : chaque objectif PvE, ses clauses ou la raison de son absence. Fichier généré, hors Git."""
    lines = ["# Chambre forte → activités (généré)", "", "Règles : `builder/config/vault-matches.json`. Une ligne par clause ; l'une suffit.", ""]
    for key, o in sorted(chest["objectives"].items(), key=lambda x: titles.get(f"objectives.{x[0]}.title", "")):
        title = titles.get(f"objectives.{key}.title", key)
        if "match" in o:
            text = " · ".join(", ".join(f"{k}={v}" for k, v in c.items()) or "partout" for c in o["match"])
            lines.append(f"- {key} {title} → {text}")
        elif key in unmatched:
            lines.append(f"- {key} {title} → **sans correspondance** : {unmatched[key]}")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def write_rewards(path: Path, acts: dict[str, Any], review: dict[str, list[str]]) -> None:
    """Relecture de D97 : par page d'activité, récompenses garanties retenues, lignes écartées. Fichier généré, hors Git."""
    lines = ["# Récompenses garanties des activités (généré)", "", "Règles : `builder/config/activities.json` `rewardLimits`.", ""]
    kept = {a["wiki"]: a.get("rewards", []) for a in acts.values() if "cycle" in a}
    for page in sorted(review):
        shown = ", ".join(f"{r['name']} ×{r['qty']}" + (f" ({r['limit']})" if "limit" in r else "") for r in kept.get(page, []))
        lines.append(f"- {page} → {shown or '—'}" + (f" ; écartées : {'; '.join(review[page])}" if review[page] else ""))
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(prog="progression_builder.compile")
    parser.add_argument("--out", type=Path, default=ROOT / "dist")
    parser.add_argument("--cache", type=Path, default=ROOT / "samples/builder")
    parser.add_argument("--max-age", type=int, help="revérifier les données plus vieilles que ce nombre de jours")
    parser.add_argument("--budget", type=int, default=200, help="nombre maximal de requêtes")
    parser.add_argument("--offline", action="store_true", help="n'utiliser que le cache")
    parser.add_argument("--prices", action="store_true", help="relever les prix du jour, sans revérifier le reste")
    args = parser.parse_args(argv)
    roots = sorted(p.parent for p in (ROOT / "packs").glob("*/*/pack.json"))
    made: list[tuple[dict[str, Any], bytes]] = []
    current: Path | None = None
    try:
        src = Sources(args.cache, args.max_age, args.offline, args.budget)
        prices = Sources(args.cache, 0 if args.prices else args.max_age, args.offline, args.budget)
        maps = Maps(src)
        for current in roots:
            pack = compile_pack(current.resolve(), src, maps, load(ROOT / "builder/config/events.json"))
            made.append((pack, encode(pack)))
        current = ROOT / "catalogue"
        settings = load(ROOT / "builder/config/catalogue.json")
        data, texts = catalogue.build(src, base.build(src)[0], settings, maps, prices)
        files = {"catalogue/data.json": encode(data), **{f"catalogue/{l}.json": encode(t) for l, t in texts.items()}}
        current = ROOT / "activities"
        acts, act_words, act_left, act_review = activities.build(src, load(ROOT / "builder/config/activities.json"), maps, data, texts["en"])
        act_files = {"activities/data.json": encode(acts), **{f"activities/{l}.json": encode(t) for l, t in act_words.items()}}
        current = ROOT / "vault"
        chest, words, unmatched = vault.build(src, load(ROOT / "builder/config/vault.json"), settings,
                                              load(ROOT / "builder/config/vault-matches.json"), list(maps.by_id.values()), acts["activities"])
        chests = {"vault/data.json": encode(chest), **{f"vault/{l}.json": encode(t) for l, t in words.items()}}
        entries = sorted((entry(p, b) for p, b in made), key=lambda e: e["id"])
        if len({e["id"] for e in entries}) != len(entries):
            raise CompileError("deux packs portent le même identifiant")
    except (CompileError, SourceError, ValueError, OSError) as error:
        print(f"échec ({current.name if current else 'sources'}) :", *(error.args or (error,)), sep="\n  ", file=sys.stderr)
        return 1
    for folder in ("catalogue", "vault", "activities"):
        (args.out / folder).mkdir(parents=True, exist_ok=True)
    for name, body in {**files, **chests, **act_files}.items():
        (args.out / name).write_bytes(body)
    print(f"catalogue : {len(data['objectives'])} succès, {len(data['actions'])} actions, {sum(map(len, files.values()))} octets")
    print(f"chambre forte : {len(chest['objectives'])} objectifs, {len(chest['listings'])} récompenses, {sum(map(len, chests.values()))} octets")
    print(f"activités : {len(acts['activities'])} (méta-événements, world boss, convergences, fractales), {len(act_left)} écartées : {', '.join(act_left) or 'aucune'}")
    matched = sum("match" in o for o in chest["objectives"].values())
    print(f"chambre forte : {matched} objectifs PvE reliés aux activités, {len(unmatched)} sans correspondance (build/vault/MATCHES.md)")
    write_matches(ROOT / "build/vault/MATCHES.md", chest, words["en"], unmatched)
    write_rewards(ROOT / "build/activities/REWARDS.md", acts["activities"], act_review)
    given = sum("rewards" in a for a in acts["activities"].values())
    print(f"activités : {given} avec récompenses garanties, {len(act_review) - given} sans (build/activities/REWARDS.md)")
    described = lambda found: [{"file": n, "bytes": len(b), "sha256": hashlib.sha256(b).hexdigest()} for n, b in found.items()]
    about = described(files)
    # Le manifeste en dernier : il ne désigne jamais un fichier absent.
    (args.out / "packs").mkdir(parents=True, exist_ok=True)
    for (_, body), e in ((x, entry(*x)) for x in made):
        (args.out / e["file"]).write_bytes(body)
        print(f"{e['id']} {e['version']} : {e['bytes']} octets, {src.downloads} téléchargement(s)")
    manifest = {"format": FORMAT, "packs": entries, "catalogue": about, "vault": described(chests), "activities": described(act_files)}
    (args.out / "manifest.json").write_bytes(encode({**manifest, "updated": updated(args.out / "manifest.json", manifest)}))
    return 0


def updated(path: Path, manifest: dict[str, Any]) -> str:
    """Heure UTC du dernier changement des fichiers publiés : celle du manifeste précédent s'ils sont identiques."""
    try:
        before = json.loads(path.read_bytes())
    except (OSError, ValueError):
        before = {}
    if isinstance(before, dict) and isinstance(before.get("updated"), str) and {k: before.get(k) for k in manifest} == manifest:
        return before["updated"]
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
