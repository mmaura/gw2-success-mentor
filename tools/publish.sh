#!/usr/bin/env bash
# Publie client/dist sur la branche gh-pages (D77). Ne touche ni à la branche courante, ni aux fichiers.
#   tools/publish.sh          construit et contrôle, sans rien envoyer
#   tools/publish.sh --push   envoie aussi : accord du propriétaire requis
set -euo pipefail
cd "$(dirname "$0")/.."
tools/check.sh
(cd client && npm run -s build)
touch client/dist/.nojekyll
if grep -rIlE "/home/|/mnt/" client/dist; then echo "chemin local dans le site : publication refusée" >&2; exit 1; fi
if grep -nE '(src|href)="/' client/dist/index.html; then echo "adresse absolue : le site ne marcherait pas dans un sous-dossier" >&2; exit 1; fi
echo "prêt : $(find client/dist -type f | wc -l) fichiers, $(du -sh client/dist | cut -f1)"
[ "${1:-}" = "--push" ] || exit 0
if [ -n "$(git status --porcelain)" ]; then echo "modifications non commitées : publication refusée" >&2; exit 1; fi
index=$(mktemp -u)
trap 'rm -f "$index"' EXIT
export GIT_INDEX_FILE=$index
git --work-tree=client/dist add -Af .
tree=$(git write-tree)
unset GIT_INDEX_FILE
parent=()
if [ -n "$(git ls-remote --heads origin gh-pages)" ]; then
  git fetch -q origin gh-pages
  parent=(-p "$(git rev-parse FETCH_HEAD)")
fi
commit=$(git commit-tree "$tree" ${parent[@]+"${parent[@]}"} -m "Publie $(git rev-parse --short HEAD)")
git push origin "$commit:refs/heads/gh-pages"
