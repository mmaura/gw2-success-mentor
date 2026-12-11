#!/usr/bin/env bash
# Tous les contrôles, une ligne chacun ; le détail seulement en cas d'échec.
#   tools/check.sh [engine|client|builder|index|ui]…   sans argument : tout sauf ui
cd "$(dirname "$0")/.." || exit 1
status=0
step() { # nom, dossier, résumé (expression rationnelle), commande…
  local name=$1 dir=$2 summary=$3 out; shift 3
  if out=$(cd "$dir" && "$@" 2>&1); then
    echo "OK     $name  $(grep -E "$summary" <<<"$out" | tr '\n' ' ')"
  else
    status=1
    echo "ÉCHEC  $name"
    # Les messages utiles ; les tests réussis sont passés sous silence.
    grep -vE '^ *(ok |# Subtest|duration_ms|type:|---|\.\.\.|[0-9]+\.\.[0-9]+)' <<<"$out" | tail -40
  fi
}
for part in "${@:-engine client builder index}"; do for p in $part; do case $p in
  engine)  step engine engine '^# (pass|fail)' npm test -s ;;
  client)  step client client '^# (pass|fail)' npm test -s ;;
  builder) step builder builder '^(Ran|OK)' python3 -m unittest discover -s tests ;;
  index)   step index . '^fiches' python3 tools/code-index.py check ;;
  ui)      step ui . '^essais' bash -c '(cd client && npm run -s build) >/dev/null && node tools/ui-test/run.mjs' ;;
  *) echo "inconnu : $p" >&2; exit 2 ;;
esac; done; done
exit $status
