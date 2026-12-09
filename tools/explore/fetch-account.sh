#!/usr/bin/env bash
# Exploration : données personnelles du compte (clé requise). Sortie : samples/account/
# Contient des données personnelles : à ne jamais versionner ni transmettre.
source "$(dirname "$0")/lib.sh"
load_key
OUT="$SAMPLES_DIR/account"
Q="v=latest&lang=$GW2_LANG"

fetch "$GW2_API/v2/tokeninfo?$Q" "$OUT/tokeninfo.json" auth
fetch "$GW2_API/v2/account?$Q"   "$OUT/account.json"   auth

# Progression des succès (portée compte).
fetch "$GW2_API/v2/account/achievements?$Q" "$OUT/achievements.json" auth

# États de reset exposés par l'API (cooldowns observables).
for ep in worldbosses mapchests dailycrafting dungeons raids; do
  fetch "$GW2_API/v2/account/$ep?$Q" "$OUT/$ep.json" auth
done

# Maîtrises et progression.
fetch "$GW2_API/v2/account/masteries?$Q"       "$OUT/masteries.json"       auth
fetch "$GW2_API/v2/account/mastery/points?$Q"  "$OUT/mastery-points.json"  auth
fetch "$GW2_API/v2/account/progression?$Q"     "$OUT/progression.json"     auth

# Personnages : liste, puis noyau et étapes d'histoire de chacun (portée CHARACTER).
fetch "$GW2_API/v2/characters?$Q" "$OUT/characters.json" auth
i=0
while IFS= read -r name; do
  enc="$(jq -rn --arg s "$name" '$s|@uri')"
  fetch "$GW2_API/v2/characters/$enc/core?$Q"   "$OUT/characters/$i-core.json"   auth
  fetch "$GW2_API/v2/characters/$enc/quests?$Q" "$OUT/characters/$i-quests.json" auth
  i=$((i + 1))
done < <(jq -r '.[]' "$OUT/characters.json")
