#!/usr/bin/env python3
"""Crochet Claude Code avant Read et Bash : refuse d'afficher en entier un fichier de plus de 80 lignes (AGENTS.md).

Entrée : l'appel d'outil en JSON. Sortie 2 et message = refus ; 0 = laisser passer, y compris si l'entrée est illisible.
Passage voulu par le propriétaire : `allow_large` de Read.
"""
from __future__ import annotations

import json
import re
import shlex
import sys
from pathlib import Path

WHOLE, PART = 80, 150
NOT_TEXT = {".png", ".jpg", ".jpeg", ".gif", ".webp", ".pdf", ".ipynb"}


def length(path: Path) -> int:
    try:
        return 0 if path.suffix.lower() in NOT_TEXT else path.read_bytes().count(b"\n")
    except OSError:
        return 0


def refusal(path: Path, shown: int) -> str:
    return (f"Lecture refusée : {path.name} montrerait {shown} lignes. Lire un passage : tools/code-index.py list {path}, "
            f"puis show {path} NOM ; sinon grep -n, ou Read avec offset et limit (au plus {PART}).")


def of_read(args: dict, cwd: Path) -> str | None:
    path = cwd / args.get("file_path", "")
    if args.get("allow_large"):
        return None
    total = length(path)
    if args.get("limit") is None:
        shown = total - max(0, (args.get("offset") or 1) - 1)
        return refusal(path, shown) if shown > WHOLE else None
    shown = min(total, args["limit"])
    return refusal(path, shown) if shown > PART else None


def of_bash(command: str, cwd: Path) -> str | None:
    """Les `cat` et `sed -n a,bp` affichés tels quels ; un résultat filtré ou redirigé n'est pas concerné."""
    command = re.sub(r"<<-?\s*(['\"]?)(\w+)\1([^\n]*)\n.*?\n\2(?=\n|$)", r"<\3\n", command, flags=re.S)
    for part in re.split(r"&&|\|\||;|\n", command):
        try:
            words = shlex.split(part)
        except ValueError:
            continue
        if not words:
            continue
        if words[0] == "cd" and len(words) > 1:
            cwd = cwd / Path(words[1]).expanduser()
        if re.search(r"[|<>]", part):
            continue
        if words[0] == "cat":
            paths = [f for w in words[1:] if not w.startswith("-") for f in (cwd.glob(w) if "*" in w and not w.startswith("/") else [cwd / w])]
            for path in paths:
                if (n := length(path)) > WHOLE:
                    return refusal(path, n)
            if (n := sum(map(length, paths))) > 2 * WHOLE:
                return f"Lecture refusée : {len(paths)} fichiers, {n} lignes d'un coup. N'afficher que les passages utiles."
        elif words[:2] == ["sed", "-n"] and len(words) == 4 and (m := re.fullmatch(r"(\d+),(\d+|\$)p", words[2])):
            path = cwd / words[3]
            total = length(path)
            shown = (total if m[2] == "$" else min(total, int(m[2]))) - int(m[1]) + 1
            if shown > PART:
                return refusal(path, shown)
    return None


def problem(call: dict) -> str | None:
    args, cwd = call.get("tool_input", {}), Path(call.get("cwd") or ".")
    match call.get("tool_name"):
        case "Read":
            return of_read(args, cwd)
        case "Bash":
            return of_bash(args.get("command", ""), cwd)
    return None


if __name__ == "__main__":
    try:
        message = problem(json.load(sys.stdin))
    except (ValueError, TypeError, AttributeError, KeyError):
        message = None
    if message:
        print(message, file=sys.stderr)
        sys.exit(2)
