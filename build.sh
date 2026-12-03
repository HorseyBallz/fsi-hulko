#!/bin/sh
# Builds the FSI tracker (fsi.hulko.xyz) into site/: src/ as it is, plus pwa/ (app icons and manifest; images go to img/).
# The code is the FIT tracker's 5.0.0 (../fit-hulko/src), but FSI has its own version line (1.0.0 Kaplan, js/changelog*.js) and look:
# css/tokens.css (palette, Sofia Sans), css/fsi.css (the drawing sheet, loaded last), the mark's Kaplan runner (js/gate.js SPARK), pwa/ icons.
# What differs in content: src/js/core.js (B-STR curriculum, rules, the programme layer), src/js/programmes.js (the other
# FSI bachelor programmes, made by tools/programmes.sh from VUT's pages), src/js/faculty.js (texts), src/img/logo-*.svg. No functions/: no user counter or sync; /api/version is a static file written here from APP_VER.
set -e
cd "$(dirname "$0")"
S=site
rm -rf $S; mkdir -p $S/img
for f in pwa/*; do case $(basename "$f") in *.png|*.svg) cp "$f" $S/img/;; *) cp "$f" $S/;; esac; done
cp -R src/. $S/
# what js/version.js asks for (a function on FIT): the newest version, so an open older tracker offers the update
mkdir -p $S/api
node -e 'const m=/APP_VER="(\d+\.\d+\.\d+)"/.exec(require("fs").readFileSync(process.argv[1],"utf8"));if(!m)throw Error("no APP_VER");
  process.stdout.write(JSON.stringify({latest:m[1]}))' src/js/changelog.js > $S/api/version
# the offline worker installs only if every file it keeps is there
node -e 'const fs=require("fs"),[sw,dir]=process.argv.slice(1),m=/const CORE=(\[[\s\S]*?\]);/.exec(fs.readFileSync(sw,"utf8"));
  if(!m)throw Error("no CORE in "+sw);const miss=JSON.parse(m[1]).filter(p=>p!=="./"&&!fs.existsSync(dir+"/"+p));
  if(miss.length){console.error("sw.js keeps files the site does not have: "+miss.join(" "));process.exit(1)}' $S/sw.js $S
find $S -type d -exec chmod 755 {} +; find $S -type f -exec chmod 644 {} +
echo "built $S/"
