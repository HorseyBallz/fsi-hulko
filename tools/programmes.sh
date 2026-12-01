#!/bin/sh
# Rebuilds src/js/programmes.js (FSI's bachelor programmes besides B-STR) from VUT's curriculum pages:
# downloads each programme page (and B-ZSI's two specialisation pages) in Czech and English, then parses them.
# Check the totals it prints (compulsory + PV should make each programme's total) before using the new file.
set -e
cd "$(dirname "$0")/.."
D=$(mktemp -d)
for id in 9639 9640 9641 9642 9643 9644 9645 9646 9648 9650; do
  curl -sfL -o $D/p$id.html https://www.vut.cz/studenti/programy/program/$id
  curl -sfL -o $D/e$id.html https://www.vut.cz/en/students/programmes/programme/$id
done
for id in 17961 17962; do
  curl -sfL -o $D/o$id.html https://www.vut.cz/studenti/programy/obor/$id
  curl -sfL -o $D/eo$id.html https://www.vut.cz/en/students/programmes/branch/$id
done
python3 -I tools/programmes.py $D src/js/programmes.js
rm -rf $D
