#!/usr/bin/env bash
# تشغيل IG Studio — يتأكد من المكتبات ثم يشغل السيرفر
set -e
cd "$(dirname "$0")"

if [ ! -d node_modules ]; then
  echo "→ تثبيت مكتبات السيرفر…"
  npm install
fi

if [ ! -d web/dist ]; then
  echo "→ بناء الواجهة…"
  (cd web && npm install && npm run build)
fi

echo "→ IG Studio يعمل على http://0.0.0.0:${PORT:-3000}"
exec node server/index.mjs
