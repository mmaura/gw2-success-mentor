# shellcheck shell=bash
# Fonctions communes aux scripts d'exploration (outils jetables, hors Data Builder).
# Usage : source "$(dirname "$0")/lib.sh"

set -euo pipefail

EXPLORE_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SAMPLES_DIR="${SAMPLES_DIR:-$EXPLORE_ROOT/samples}"
GW2_API="https://api.guildwars2.com"
GW2_LANG="${GW2_LANG:-en}"
USER_AGENT="gw2-success-mentor-explore/0.1"
# Limite API GW2 : 300 requêtes/min par IP. 0,3 s entre requêtes reste en dessous.
PAUSE="${PAUSE:-0.3}"

die() { echo "erreur : $*" >&2; exit 1; }

# Clé API : variable GW2_API_KEY, sinon fichier local hors dépôt (jamais dans Git, I2).
load_key() {
  if [[ -z "${GW2_API_KEY:-}" ]]; then
    local f="${XDG_CONFIG_HOME:-$HOME/.config}/gw2-success-mentor/api-key"
    [[ -r "$f" ]] || die "clé absente : définir GW2_API_KEY ou créer $f"
    GW2_API_KEY="$(<"$f")"
  fi
}

# fetch URL FICHIER [auth] : télécharge en JSON, réessaie sur 429/5xx.
# La clé passe par la configuration curl sur stdin : elle n'apparaît pas dans la liste des processus.
fetch() {
  local url="$1" out="$2" auth="${3:-}" code attempt
  mkdir -p "$(dirname "$out")"
  for attempt in 1 2 3 4; do
    if [[ -n "$auth" ]]; then
      code=$(printf 'header = "Authorization: Bearer %s"\n' "$GW2_API_KEY" |
        curl -sS -K - -A "$USER_AGENT" -o "$out.tmp" -w '%{http_code}' "$url")
    else
      code=$(curl -sS -A "$USER_AGENT" -o "$out.tmp" -w '%{http_code}' "$url")
    fi
    sleep "$PAUSE"
    case "$code" in
      200|206) jq . "$out.tmp" > "$out" && rm -f "$out.tmp"; echo "ok   $out"; return 0 ;;
      429|5*)  echo "attente ($code, essai $attempt) $url" >&2; sleep $((attempt * 10)) ;;
      *)       echo "échec ($code) $url : $(head -c 200 "$out.tmp")" >&2; rm -f "$out.tmp"; return 1 ;;
    esac
  done
  rm -f "$out.tmp"; return 1
}

# fetch_all CHEMIN FICHIER : liste des IDs, puis objets par lots de 200 (?ids=), trié par ID.
# La pagination (?page=) a été écartée : constaté non stable (doublons et absents sur /v2/achievements).
# Échoue si l'export ne contient pas exactement les IDs annoncés.
fetch_all() {
  local path="$1" out="$2" tmpdir n=0 expected got
  tmpdir="$(mktemp -d)"
  fetch "$GW2_API$path?v=latest" "$tmpdir/ids.json" >/dev/null
  while IFS= read -r batch; do
    fetch "$GW2_API$path?ids=$batch&v=latest&lang=$GW2_LANG" "$tmpdir/batch-$n.json" >/dev/null
    n=$((n + 1))
  done < <(jq -r '. as $a | range(0; length; 200) | $a[.:.+200] | map(tostring) | join(",")' "$tmpdir/ids.json")
  mkdir -p "$(dirname "$out")"
  find "$tmpdir" -name 'batch-*.json' -print0 | xargs -0 jq -s 'add | unique_by(.id) | sort_by(.id)' > "$out"
  expected="$(jq -c 'sort' "$tmpdir/ids.json")"
  got="$(jq -c '[.[].id] | sort' "$out")"
  rm -rf "$tmpdir"
  [[ "$expected" == "$got" ]] || die "export incomplet : $out"
  echo "ok   $out ($(jq length "$out") éléments, complet)"
}
