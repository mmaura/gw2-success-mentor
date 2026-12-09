#!/usr/bin/env bash
# Exploration (D26) : émission d'un subtoken depuis la clé principale, comme le fera l'application.
# Usage : check-subtoken.sh [JOURS]   (durée demandée, 30 par défaut)
# N'affiche jamais la clé ni un subtoken : seulement codes HTTP et charge utile JWT sans `sub`.
source "$(dirname "$0")/lib.sh"
load_key
DAYS="${1:-30}"
[[ "$DAYS" =~ ^[0-9]+$ ]] || die "durée invalide : $DAYS"
# Droits minimaux constatés par les cas d'étude (Q12, exploration/api-access.md §3).
PERMS="account,progression,characters,inventories,wallet,unlocks,wvw"

get() { printf 'url = "%s"\n' "$1" | curl -sS -K - -A "$USER_AGENT" -w '\n%{http_code}'; sleep "$PAUSE"; }
code() { get "$1" | tail -n 1; }
payload() { cut -d. -f2 <<<"$1" | tr '_-' '/+' | { base64 -d 2>/dev/null; true; } | jq -c 'del(.sub)'; }
issue() {  # issue PERMISSIONS EXPIRATION -> subtoken (vide si échec)
  local r; r="$(get "$GW2_API/v2/createsubtoken?access_token=$GW2_API_KEY&permissions=$1&expire=$2")"
  [[ "$(tail -n 1 <<<"$r")" == 200 ]] || { echo "échec ($(tail -n 1 <<<"$r")) : $(sed '$d' <<<"$r" | jq -c .)" >&2; return 0; }
  sed '$d' <<<"$r" | jq -r '.subtoken // empty'
}

echo "== Clé principale : droits disponibles"
get "$GW2_API/v2/tokeninfo?access_token=$GW2_API_KEY" | sed '$d' | jq -c '{permissions}'

echo "== Subtoken D26 : $PERMS, $DAYS jours"
exp="$(date -u -d "+$DAYS days" +%Y-%m-%dT%H:%M:%SZ)"
st="$(issue "$PERMS" "$exp")"
[[ -n "$st" ]] || die "aucun subtoken émis"
p="$(payload "$st")"
echo "charge utile : $p"
echo "expiration demandée : $exp ; obtenue : $(jq -r '.exp | todate' <<<"$p")"

echo "== Usage du subtoken sur les points des cas d'étude"
for ep in account account/achievements account/materials account/bank account/inventory account/wallet \
          account/legendaryarmory account/wvw characters; do
  printf '%-26s %s\n' "/v2/$ep" "$(code "$GW2_API/v2/$ep?access_token=$st")"
done
printf '%-26s %s (attendu 403 : droit non accordé)\n' "/v2/commerce/transactions" "$(code "$GW2_API/v2/commerce/transactions/current/buys?access_token=$st")"

echo "== Durée maximale : expiration demandée → obtenue"
for d in 90 365 3650; do
  e="$(date -u -d "+$d days" +%Y-%m-%dT%H:%M:%SZ)"
  s="$(issue account "$e")"
  [[ -n "$s" ]] && echo "$d jours → $(payload "$s" | jq -r '.exp | todate') ; usage : $(code "$GW2_API/v2/account?access_token=$s")"
done
