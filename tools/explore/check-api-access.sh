#!/usr/bin/env bash
# Exploration (Q13, Q14) : CORS de l'API GW2 et comportement des subtokens.
# N'affiche jamais la clé ni un subtoken : seulement codes HTTP, en-têtes CORS et charge utile JWT sans `sub`.
# Crée des subtokens de courte durée (10 min) aux droits restreints.
source "$(dirname "$0")/lib.sh"
load_key
ORIGIN="https://example.org"
EXP="$(date -u -d '+10 minutes' +%Y-%m-%dT%H:%M:%SZ)"

# get URL : code HTTP et corps, URL passée par stdin (jamais dans la liste des processus).
get() { printf 'url = "%s"\n' "$1" | curl -sS -K - -A "$USER_AGENT" -w '\n%{http_code}'; sleep "$PAUSE"; }
code() { get "$1" | tail -n 1; }
subtoken() { get "$GW2_API/v2/createsubtoken?access_token=$1&permissions=$2&expire=$3${4:+&urls=$4}" | sed '$d' | jq -r '.subtoken // empty'; }
payload() { cut -d. -f2 <<<"$1" | tr '_-' '/+' | { base64 -d 2>/dev/null; true; } | jq -c 'del(.sub)'; }
cors() { curl -sS -o /dev/null -D - -A "$USER_AGENT" "$@" | grep -i -E '^HTTP|^access-control' | tr -d '\r'; sleep "$PAUSE"; }

echo "== Q13 : OPTIONS (préflight) sur un point authentifié et sur un point public"
cors -X OPTIONS -H "Origin: $ORIGIN" -H "Access-Control-Request-Method: GET" \
  -H "Access-Control-Request-Headers: authorization" "$GW2_API/v2/account"
cors -X OPTIONS -H "Origin: $ORIGIN" -H "Access-Control-Request-Method: GET" "$GW2_API/v2/build"
echo "== Q13 : GET avec ?access_token= et Origin"
printf 'url = "%s/v2/tokeninfo?access_token=%s"\n' "$GW2_API" "$GW2_API_KEY" | cors -K - -H "Origin: $ORIGIN"

echo "== Q14 : subtoken account,progression"
s="$(subtoken "$GW2_API_KEY" account,progression "$EXP")"
echo "charge utile : $(payload "$s")"
echo "account : $(code "$GW2_API/v2/account?access_token=$s")   wallet (non accordé) : $(code "$GW2_API/v2/account/wallet?access_token=$s")"

echo "== Q14 : restriction urls=/v2/account/achievements"
s="$(subtoken "$GW2_API_KEY" account,progression "$EXP" /v2/account/achievements)"
echo "achievements : $(code "$GW2_API/v2/account/achievements?access_token=$s")   account : $(code "$GW2_API/v2/account?access_token=$s")"

echo "== Q14 : subtoken émis depuis un subtoken, droits et durée étendus demandés"
p="$(subtoken "$GW2_API_KEY" account "$EXP")"
c="$(subtoken "$p" account,wallet "$(date -u -d '+30 days' +%Y-%m-%dT%H:%M:%SZ)")"
echo "parent : $(payload "$p")"; echo "enfant : $(payload "$c")"

echo "== Q14 : expiration passée, permission inconnue, sans expiration"
s="$(subtoken "$GW2_API_KEY" account 2020-01-01T00:00:00Z)"
echo "passée : $(payload "$s") usage : $(code "$GW2_API/v2/account?access_token=$s")"
echo "inconnue : $(payload "$(subtoken "$GW2_API_KEY" account,foo "$EXP")")"
s="$(get "$GW2_API/v2/createsubtoken?access_token=$GW2_API_KEY&permissions=account" | sed '$d' | jq -r .subtoken)"
echo "sans expiration : $(payload "$s")   maintenant : $(date -u +%s)"

echo "== Q12 : progression sans account"
s="$(subtoken "$GW2_API_KEY" progression "$EXP")"
echo "account/achievements : $(code "$GW2_API/v2/account/achievements?access_token=$s")"
