#!/usr/bin/env bash
# Exploration : référentiels publics de l'API GW2 (sans clé). Sortie : samples/public/
source "$(dirname "$0")/lib.sh"
OUT="$SAMPLES_DIR/public"
Q="v=latest&lang=$GW2_LANG"

fetch "$GW2_API/v2/build" "$OUT/build.json"

# Succès : structure complète (catégories, groupes, succès avec paliers, bits, prérequis, drapeaux).
fetch "$GW2_API/v2/achievements/groups?ids=all&$Q"     "$OUT/achievements-groups.json"
fetch "$GW2_API/v2/achievements/categories?ids=all&$Q" "$OUT/achievements-categories.json"
fetch_all "/v2/achievements" "$OUT/achievements.json"

# Activités à reset (identifiants des cooldowns suivis par l'API).
for ep in worldbosses mapchests dailycrafting dungeons raids; do
  fetch "$GW2_API/v2/$ep?ids=all&$Q" "$OUT/$ep.json"
done

# Histoire : saisons, épisodes, étapes (progression suivie par personnage).
for ep in stories/seasons stories quests; do
  fetch "$GW2_API/v2/$ep?ids=all&$Q" "$OUT/${ep//\//-}.json"
done

# Cartes et maîtrises (localisation, déblocages).
fetch_all "/v2/maps" "$OUT/maps.json"
fetch "$GW2_API/v2/masteries?ids=all&$Q" "$OUT/masteries.json"
