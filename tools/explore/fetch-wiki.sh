#!/usr/bin/env bash
# Exploration : wikitext de pages du wiki officiel via l'API MediaWiki (contenu GFDL).
# Usage : fetch-wiki.sh "Titre de page" ["Autre titre" ...]   Sortie : samples/wiki/
source "$(dirname "$0")/lib.sh"
OUT="${OUT:-$SAMPLES_DIR/wiki}"
WIKI_API="${WIKI_API:-https://wiki.guildwars2.com/api.php}"   # wiki français : https://wiki-fr.guildwars2.com/api.php
PAUSE="${PAUSE:-1}"   # faible volume : 1 requête/s

[[ $# -gt 0 ]] || die "usage : $0 \"Titre\" [...]"
for title in "$@"; do
  enc="$(jq -rn --arg s "$title" '$s|@uri')"
  file="$OUT/$(tr ' /' '__' <<<"$title").json"
  fetch "$WIKI_API?action=parse&format=json&formatversion=2&redirects=1&prop=wikitext&page=$enc" "$file"
done
