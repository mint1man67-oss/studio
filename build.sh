#!/bin/bash
# يبني app.js المنشور من المصدر المقروء app.src.js
# الاستخدام: ./build.sh   (محتاج Node + terser: npm i terser)
set -e
cd "$(dirname "$0")"

TERSER=""
if command -v terser >/dev/null 2>&1; then TERSER="$(command -v terser)"; fi
if [ -z "$TERSER" ] && [ -x ./node_modules/.bin/terser ]; then TERSER=./node_modules/.bin/terser; fi
if [ -z "$TERSER" ] && [ -x /tmp/node_modules/.bin/terser ]; then TERSER=/tmp/node_modules/.bin/terser; fi
if [ -z "$TERSER" ]; then echo "terser مش موجود. نصّبه: npm i terser"; exit 1; fi

"$TERSER" app.src.js -c -m --comments false -o app.js
node --check app.js && echo "built $(wc -c < app.js) bytes"
