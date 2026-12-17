#!/usr/bin/env bash
# Corre todas las pruebas automáticas de la app (Playwright con Chromium).
# Uso, desde la carpeta del proyecto:  bash tests/run.sh
# Primero arma index.html y lo sirve en http://localhost:8766 (las pruebas usan esa dirección).
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
python3 "$ROOT/src/build.py" || exit 1
python3 -m http.server 8766 --directory "$ROOT" >/dev/null 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null' EXIT
sleep 1
OUT="$(mktemp -d)"; cd "$OUT" && mkdir -p gl wel
ok=0; bad=0
for t in func tour sizes ajustes welcome eye look bk sq erase lock news money parser; do
  res="$(node "$ROOT/tests/$t.js" "$OUT" 2>&1)"
  n=$(grep -c '^OK' <<<"$res"); f=$(grep -c 'FALLA' <<<"$res")
  if [ "$f" -gt 0 ] || [ "$n" -eq 0 ]; then bad=$((bad+1)); echo "✗ $t ($n bien, $f mal)"; grep -E 'FALLA|Error' <<<"$res" | head -5
  else echo "✓ $t ($n bien)"; fi
  ok=$((ok+n))
done
echo "Total: $ok comprobaciones bien. Pruebas con problemas: $bad. Capturas en $OUT"
[ "$bad" -eq 0 ]
