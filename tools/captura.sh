#!/usr/bin/env bash
# Captura la app en un paso con Chrome headless (sin servidor, por file://).
# Uso: tools/captura.sh <paso> <salida.png> [estado.json]
#   paso: datos | extra | resumen | id de zona de data.js (ojos, espalda...)
#   estado.json (opcional): estado a precargar en localStorage antes de abrir.
set -euo pipefail
paso="$1"; out="$2"; estado="${3:-}"
dir="$(cd "$(dirname "$0")/.." && pwd)"
chrome="/c/Program Files/Google/Chrome/Application/chrome.exe"
tmp="$(mktemp -d)"
page="$dir/index.html"
if [ -n "$estado" ]; then
  page="$dir/.captura-tmp.html"
  { printf '<script>localStorage.setItem("relevamiento-cuerpo-v1", %s);</script>\n' "$(python -c 'import json,sys;print(json.dumps(open(sys.argv[1],encoding="utf-8").read()))' "$estado")"; cat "$dir/index.html"; } > "$page"
fi
"$chrome" --headless=new --use-angle=swiftshader --enable-unsafe-swiftshader --window-size=${VENTANA:-1500,900} \
  --virtual-time-budget=8000 --user-data-dir="$(cygpath -w "$tmp")" --allow-file-access-from-files \
  --screenshot="$(cygpath -w "$out")" "file:///$(cygpath -m "$page")?paso=$paso" 2>/dev/null
rm -rf "$tmp"; [ -n "$estado" ] && rm -f "$page"
echo "$out"
