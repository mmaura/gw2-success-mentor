#!/usr/bin/env bash
# Exploration : contenu brut d'une page JSON du wiki officiel (ex. "Widget:Event timer/data.json").
# Usage : fetch-wiki-raw.sh "Titre" [...]   Sortie : samples/wiki-raw/
source "$(dirname "$0")/lib.sh"
OUT="$SAMPLES_DIR/wiki-raw"
PAUSE="${PAUSE:-1}"   # faible volume : 1 requête/s

[[ $# -gt 0 ]] || die "usage : $0 \"Titre\" [...]"
for title in "$@"; do
  enc="$(jq -rn --arg s "$title" '$s|@uri')"
  file="$OUT/$(tr ' /:' '___' <<<"$title")"
  [[ "$file" == *.json ]] || file="$file.json"
  fetch "https://wiki.guildwars2.com/index.php?title=$enc&action=raw" "$file"
done
