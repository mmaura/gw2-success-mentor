#!/usr/bin/env bash
# Exploration : détail d'une carte (waypoints, points d'intérêt, cœurs, défis) via /v2/continents.
# Usage : fetch-map.sh MAP_ID   (nécessite samples/public/maps.json, produit par fetch-public.sh)
# Sortie : samples/public/map-<id>.json
source "$(dirname "$0")/lib.sh"
[[ $# -eq 1 ]] || die "usage : $0 MAP_ID"
maps="$SAMPLES_DIR/public/maps.json"
[[ -r "$maps" ]] || die "$maps absent : lancer fetch-public.sh"

read -r cont region floors < <(jq -r --argjson id "$1" \
  '.[] | select(.id == $id) | "\(.continent_id) \(.region_id) \(([.default_floor] + .floors) | unique | join(","))"' "$maps")
[[ -n "${cont:-}" ]] || die "carte $1 inconnue dans $maps"

# L'étage par défaut ne contient pas toujours la carte (constaté : Dragonfall 1317 absente de l'étage 1).
IFS=',' read -ra list <<<"$floors"
for floor in "${list[@]}"; do
  if fetch "$GW2_API/v2/continents/$cont/floors/$floor/regions/$region/maps/$1?v=latest&lang=$GW2_LANG" \
    "$SAMPLES_DIR/public/map-$1.json" 2>/dev/null; then
    echo "     (étage $floor)"; exit 0
  fi
done
die "carte $1 introuvable sur les étages $floors"
