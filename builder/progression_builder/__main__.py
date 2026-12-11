"""Commande : python3 -m progression_builder CONFIG [--max-age JOURS] [--offline] [--write]

Depuis `builder/`. Sans --write, rien n'est écrit dans le pack. Un pack en erreur n'est jamais écrit.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

from .check import KINDS, check
from .generate import Generator, Output
from .sources import SourceError, Sources
from .wrappers.maps import waypoints_of

ROOT = Path(__file__).resolve().parents[2]


def unique(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    out: dict[str, Any] = {}
    for k, v in pairs:
        if k in out:
            raise ValueError(f"clé en double : {k}")
        out[k] = v
    return out


def load(path: Path) -> dict[str, Any]:
    return json.loads(path.read_text(), object_pairs_hook=unique)


def load_manual(root: Path) -> dict[str, Any]:
    """pack.json et fichiers manuels réunis."""
    pack = load(root / "pack.json")
    for kind in KINDS:
        pack.setdefault(kind, {})
    for f in sorted((root / "objectives").glob("*.json")):
        for kind, items in load(f).items():
            if kind not in KINDS:
                raise ValueError(f"{f.name} : section {kind} inconnue")
            if double := set(items) & set(pack[kind]):
                raise ValueError(f"{f.name} : {kind} en double {sorted(double)}")
            pack[kind].update(items)
    return pack


def merge(manual: dict[str, Any], out: Output) -> dict[str, Any]:
    """Le manuel l'emporte ; entre fichiers générés, un doublon doit être identique."""
    pack = {k: dict(v) for k, v in manual.items() if isinstance(v, dict)}
    seen: dict[tuple[str, str], Any] = {}
    for name, doc in out.files.items():
        for kind, items in doc.items():
            for key, value in items.items():
                if seen.setdefault((kind, key), value) != value:
                    raise ValueError(f"{name} : {kind}/{key} diffère d'un autre fichier généré")
                pack[kind].setdefault(key, value)
    return pack


def dump(data: Any) -> str:
    return json.dumps(data, ensure_ascii=False, indent=1) + "\n"


def report(out: Output, names: dict[int, str]) -> str:
    lines = ["# Points à compléter (généré)", ""]
    for key in sorted(out.review, key=lambda k: int(k[4:])):
        lines.append(f"- {key[4:]} {names[int(key[4:])]} : {', '.join(out.review[key])}")
    return "\n".join(lines) + "\n"


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(prog="progression_builder")
    parser.add_argument("config", type=Path)
    parser.add_argument("--cache", type=Path, default=ROOT / "samples/builder")
    parser.add_argument("--max-age", type=int, help="revérifier les données plus vieilles que ce nombre de jours")
    parser.add_argument("--budget", type=int, default=200, help="nombre maximal de requêtes")
    parser.add_argument("--offline", action="store_true", help="n'utiliser que le cache")
    parser.add_argument("--write", action="store_true", help="écrire dans le pack")
    args = parser.parse_args(argv)
    config = load(args.config)
    root = ROOT / config["pack"]
    manual = load_manual(root)
    src = Sources(args.cache, args.max_age, args.offline, args.budget)
    try:
        gen = Generator(src, config, manual)
        out = gen.run()
        pack = merge(manual, out)
        waypoints: set[int] = set()
        for m in {x["map"] for x in pack["locations"].values()}:
            waypoints |= {w["id"] for w in waypoints_of(gen.maps.detail(m))}
        # Contenu manuel compris : seul le propriétaire peut déclarer le pack vérifié pour une version du jeu.
        build = src.api("/v2/build")["id"] if args.max_age is not None and not args.offline else None
        api = src.api_ids("/v2/achievements", [o["api"] for o in pack["objectives"].values()])
    except (SourceError, ValueError) as error:
        print(f"échec : {error}", file=sys.stderr)
        return 1
    if args.max_age is not None and not args.offline and build != pack["pack"]["gameBuild"]:
        print(f"attention : le jeu est en version {build}, le pack est vérifié pour {pack['pack']['gameBuild']} (D45) ; "
              "changer gameBuild dans pack.json après relecture du contenu manuel")
    texts = {l: {**out.texts.get(l, {}), **load(root / f"texts/{l}.json")} for l in pack["pack"]["languages"]}
    errors = out.errors + check(pack, texts, api, waypoints, set(gen.stories.quests["en"]))
    rep = report(out, {i: a["name"] for i, a in gen.ach["en"].items()})
    made = sum(len(d.get("actions", {})) for d in out.files.values())
    print(f"{len(pack['objectives'])} objectifs, {len(pack['actions'])} actions dont {made} générées, "
          f"{len(out.review)} à compléter, {len(errors)} erreur(s), {src.downloads} téléchargement(s)")
    print(*errors, sep="\n")
    if args.write and not errors:
        target = root / "generated"
        (target / "texts").mkdir(parents=True, exist_ok=True)
        for name, doc in out.files.items():
            (target / name).write_text(dump(doc))
        for l, t in out.texts.items():
            (target / "texts" / f"{l}.json").write_text(dump(dict(sorted(t.items()))))
        (target / "REVIEW.md").write_text(rep)
    else:
        print(rep)
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
