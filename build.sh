#!/bin/bash
# يبني app.js المنشور من المصدر المقروء (app.src.js + app.src.part2.js)
# الاستخدام: ./build.sh   (محتاج Node + terser: npm i terser)
set -e
cd "$(dirname "$0")"

TERSER=""
if command -v terser >/dev/null 2>&1; then TERSER="$(command -v terser)"; fi
if [ -z "$TERSER" ] && [ -x ./node_modules/.bin/terser ]; then TERSER=./node_modules/.bin/terser; fi
if [ -z "$TERSER" ] && [ -x /tmp/node_modules/.bin/terser ]; then TERSER=/tmp/node_modules/.bin/terser; fi
if [ -z "$TERSER" ]; then echo "terser مش موجود. نصّبه: npm i terser"; exit 1; fi

# المصدر مقسوم على ملفين (كل ملف تحت حد الرفع من محرر GitHub)
cat app.src.js app.src.part2.js > .studio.src.tmp.js
"$TERSER" .studio.src.tmp.js -c -m --comments false -o app.js
rm -f .studio.src.tmp.js
node --check app.js && echo "built $(wc -c < app.js) bytes"
