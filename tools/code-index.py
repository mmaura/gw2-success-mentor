#!/usr/bin/env python3
"""Se repérer dans le code sans lire les fichiers entiers (docs/code/INDEX.md).

  tools/code-index.py list FICHIER         fonctions et lignes
  tools/code-index.py show FICHIER NOM…    seulement ces passages
      .css : sections « === nom === » ; .svelte : aussi « markup » et les {#snippet}
  tools/code-index.py check                les fiches de docs/code/ correspondent-elles au code ?
"""
from __future__ import annotations

import ast
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SHEETS = ROOT / "docs/code"
CODE = ("engine/src/*.ts", "engine/tools/*.ts", "builder/progression_builder/*.py", "builder/progression_builder/wrappers/*.py",
        "client/src/**/*.ts", "client/src/**/*.svelte", "client/*.ts", "tools/*.*", "tools/ui-test/*")
BUDGETS = {"INDEX.md": 40}
BUDGET = 80
TOP = re.compile(r"^(?:  )?(?:export )?(?:async )?(?:function|const|let|class|interface|type) (\w+)|^  (?:private |readonly |static )*(?:async )?(\w+)(?:\(| = \()")
SECTION = re.compile(r"/\* === (\w+) ===")
NOT_NAMES = {"if", "for", "while", "switch", "return", "catch"}


def symbols(path: Path) -> list[tuple[str, int, int]]:
    """Nom, première et dernière ligne."""
    text = path.read_text()
    if path.suffix == ".py":
        out = []
        for node in ast.walk(ast.parse(text)):
            if isinstance(node, (ast.FunctionDef, ast.ClassDef)):
                out.append((node.name, min([node.lineno, *(d.lineno for d in node.decorator_list)]), node.end_lineno or node.lineno))
            elif isinstance(node, ast.Assign) and node.col_offset == 0 and isinstance(node.targets[0], ast.Name):
                out.append((node.targets[0].id, node.lineno, node.end_lineno or node.lineno))
        return sorted(out, key=lambda x: x[1])
    lines = text.split("\n")
    if path.suffix == ".css":
        starts = [(m[1], n) for n, line in enumerate(lines, 1) if (m := SECTION.match(line))]
        return [(name, a, b - 1) for (name, a), b in zip(starts, [n for _, n in starts[1:]] + [len(lines) + 1])]
    if path.suffix == ".svelte" and (close := next((n for n, x in enumerate(lines, 1) if x == "</script>"), 0)):
        script = symbols_of(lines[:close - 1], path)
        snippets = [(m[1], n) for n, x in enumerate(lines, 1) if n > close and (m := re.match(r"\{#snippet (\w+)", x))]
        ends = [next((n for n, x in enumerate(lines, 1) if n > a and x.startswith("{/snippet")), len(lines)) for _, a in snippets]
        return script + [("markup", close + 1, len(lines))] + [(name, a, b) for (name, a), b in zip(snippets, ends)]
    return symbols_of(lines, path)


def symbols_of(lines: list[str], path: Path) -> list[tuple[str, int, int]]:
    found = []
    for n, line in enumerate(lines, 1):
        m = TOP.match(line)
        name = m and (m[1] or m[2])
        # Dans une fonction, une déclaration indentée n'est pas un point d'entrée ; elle l'est dans une classe ou un composant.
        if name and name not in NOT_NAMES and (not line.startswith(" ") or path.suffix == ".svelte" or ".svelte" in path.name):
            found.append((name, n))
    ends = [n for _, n in found[1:]] + [len(lines) + 1]
    out = []
    for (name, start), following in zip(found, ends):
        end = following - 1
        # Le commentaire qui précède la déclaration suivante lui appartient.
        while end > start and re.match(r"\s*(/\*\*|\*|//|$)", lines[end - 1]):
            end -= 1
        out.append((name, start, end))
    return out


def cited() -> tuple[dict[str, set[str]], list[str]]:
    """Fichiers décrits dans les fiches (« ### chemin »), fonctions citées (« `nom()` »), et erreurs de forme."""
    files: dict[str, set[str]] = {}
    errors = []
    for sheet in sorted(SHEETS.glob("*.md")):
        lines = sheet.read_text().splitlines()
        if len(lines) > (limit := BUDGETS.get(sheet.name, BUDGET)):
            errors.append(f"{sheet.name} : {len(lines)} lignes, {limit} au plus")
        now: set[str] | None = None
        for line in lines:
            if line.startswith("#"):
                now = None
                if m := re.match(r"### `?([\w./-]+\.\w+)`?", line):
                    now = files.setdefault(m[1], set())
            if now is not None:
                now.update(re.findall(r"`(\w+)\(\)`", line))
            elif names := re.findall(r"`(\w+)\(\)`", line):
                errors.append(f"{sheet.name} : fonction citée hors d'un fichier : {', '.join(names)}")
    return files, errors


def look() -> list[str]:
    """look.md cite chaque section de style.css, et aucune classe inconnue."""
    css, sheet = ROOT / "client/src/ui/style.css", (SHEETS / "look.md").read_text()
    known = set(re.findall(r"\.([a-z][\w-]*)", css.read_text()))
    missing = [f"section absente de look.md : {n}" for n, _, _ in symbols(css) if f"`{n}`" not in sheet]
    return missing + [f"classe de look.md absente de style.css : {c}" for c in re.findall(r"`\.([a-z][\w-]*)`", sheet) if c not in known]


def check() -> int:
    files, errors = cited()
    real = {str(p.relative_to(ROOT)) for pattern in CODE for p in ROOT.glob(pattern) if p.is_file() and p.name != "__init__.py"}
    errors += [f"absent des fiches : {x}" for x in sorted(real - set(files))]
    for x, names in sorted(files.items()):
        path = ROOT / x
        if not path.is_file():
            errors.append(f"fichier disparu : {x}")
        elif names:
            known = {n for n, _, _ in symbols(path)}
            errors += [f"fonction disparue de {x} : {n}" for n in sorted(names - known)]
    errors += look()
    for e in errors:
        print(e)
    print(f"fiches : {len(files)} fichiers, {len(errors)} erreur(s)")
    return 1 if errors else 0


def main(argv: list[str]) -> int:
    match argv:
        case ["check"]:
            return check()
        case ["list", name]:
            for n, a, b in symbols(Path(name)):
                print(f"{a:4}-{b:<4} {n}")
        case ["show", name, *wanted] if wanted:
            lines, found = Path(name).read_text().split("\n"), symbols(Path(name))
            if absent := set(wanted) - {n for n, _, _ in found}:
                print(f"absent : {', '.join(sorted(absent))}", file=sys.stderr)
                return 1
            for n, a, b in found:
                if n in wanted:
                    print(f"--- {name}:{a}", *lines[a - 1:b], sep="\n")
        case _:
            print(__doc__)
            return 2
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
