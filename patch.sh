#!/usr/bin/env bash
# SlimeMC yamasi: MojoLauncher kaynagi uzerinde calisir. Bulamazsa o adimi atlar.
set -u
SRC="$1"; KIT="$2"; APP="$SRC/app_pojavlauncher/src/main"
S="$APP/res/values/strings.xml"
if [ -f "$S" ]; then
  sed -i -E 's|(<string name="app_name"[^>]*>)[^<]*|\1SLIME MC|; s|(<string name="app_short_name"[^>]*>)[^<]*|\1SLIME MC|' "$S"
  echo "[ok] uygulama adi: $(grep -m1 'name="app_name"' "$S")"
else echo "[atla] strings.xml yok"; fi
for C in $(find "$APP/res/values" -name 'colors.xml' 2>/dev/null); do
  sed -i -E 's|(<color name="(colorAccent|colorPrimary)">)[^<]*|\1#3DFF6E|' "$C" && echo "[ok] renk: $C"
done
D=$(find "$APP/assets" -name default.json 2>/dev/null | head -n1)
if [ -n "$D" ] && grep -q mControlDataList "$D"; then cp "$KIT/slime/default.json" "$D"; echo "[ok] varsayilan kontroller: $D"
else echo "[atla] varsayilan kontrol dosyasi bulunamadi"; fi
cp "$KIT/slime/logo.svg" "$APP/assets/slime_logo.svg" 2>/dev/null || true
