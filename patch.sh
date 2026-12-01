#!/usr/bin/env bash
set -Eeuo pipefail
SRC="${1:?MojoLauncher source directory missing}"
KIT="${2:?SLIME-MC repository directory missing}"
APP="$SRC/app_mojo/src/main"
STRINGS="$APP/res/values/strings.xml"
COLORS="$APP/res/values/colors.xml"
LAYOUT="$APP/res/layout/activity_mojo_ui.xml"
ASSETS="$APP/assets"
for f in "$STRINGS" "$COLORS" "$LAYOUT" "$KIT/logo.svg" "$KIT/default.json"; do
  test -f "$f" || { echo "[ERROR] Required file missing: $f"; exit 1; }
done
python3 - "$STRINGS" <<'PY'
from pathlib import Path
import re,sys
p=Path(sys.argv[1]); s=p.read_text()
s,n=re.subn(r'(<string name="app_short_name">).*?(</string>)',r'\1SLIME MC\2',s,count=1)
if n!=1: raise SystemExit("app_short_name not found")
p.write_text(s)
PY
python3 - "$COLORS" <<'PY'
from pathlib import Path
import re,sys
p=Path(sys.argv[1]); s=p.read_text()
palette={'control_button_color':'#B31FEA78','control_button_pressed_color':'#D9007A35','minebutton_color':'#39E879','minebutton_secondary':'#123522','background_app':'#07140D','background_overlay':'#153321','background_status_bar':'#041009','background_bottom_bar':'#0A1C11','icon_outline_color':'#B7FFC9','primary_text':'#F2FFF5','secondary_text':'#A5C9AF'}
for name,value in palette.items():
 pat=rf'(<color name="{re.escape(name)}">).*?(</color>)'
 s,n=re.subn(pat,lambda m:m.group(1)+value+m.group(2),s,count=1)
 if not n: s=s.replace('</resources>',f'    <color name="{name}">{value}</color>\n</resources>')
p.write_text(s)
PY
python3 - "$LAYOUT" <<'PY'
from pathlib import Path
import sys
p=Path(sys.argv[1]); s=p.read_text()
s=s.replace('android:background="@android:color/transparent"','android:background="@color/background_app"',1)
p.write_text(s)
PY
python3 - "$KIT/default.json" "$ASSETS/default.json" <<'PY'
import json,sys
from pathlib import Path
src,dst=map(Path,sys.argv[1:])
data=json.loads(src.read_text()); controls=data.get("mControlDataList")
if not isinstance(controls,list) or len(controls)<10: raise SystemExit("Invalid SLIME-MC control map")
dst.parent.mkdir(parents=True,exist_ok=True)
dst.write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n")
print(f"[OK] Installed {len(controls)} touch controls")
PY
mkdir -p "$APP/res/drawable-nodpi" "$APP/res/drawable"
rsvg-convert -w 512 -h 512 "$KIT/logo.svg" -o "$APP/res/drawable-nodpi/slime_logo.png"
for spec in "mdpi:48" "hdpi:72" "xhdpi:96" "xxhdpi:144" "xxxhdpi:192"; do
 density="${spec%%:*}"; px="${spec##*:}"; dir="$APP/res/mipmap-$density"; mkdir -p "$dir"
 convert "$APP/res/drawable-nodpi/slime_logo.png" -resize "${px}x${px}" "$dir/ic_launcher.webp"
 convert "$APP/res/drawable-nodpi/slime_logo.png" -resize "${px}x${px}" "$dir/ic_launcher_round.webp"
 convert "$APP/res/drawable-nodpi/slime_logo.png" -resize "${px}x${px}" "$dir/ic_launcher_foreground.webp"
done
cat > "$APP/res/drawable/slime_splash.xml" <<'XML'
<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item android:drawable="@color/background_app"/>
    <item><bitmap android:src="@drawable/slime_logo" android:gravity="center" android:filter="true"/></item>
</layer-list>
XML
python3 - "$APP/res/values/styles.xml" <<'PY'
from pathlib import Path
import sys
p=Path(sys.argv[1]); s=p.read_text()
needle='<style name="MojoLauncher" parent="@style/Theme.AppCompat.NoActionBar">'
if needle not in s: raise SystemExit("MojoLauncher style not found")
if 'android:windowBackground' not in s: s=s.replace(needle,needle+'\n        <item name="android:windowBackground">@drawable/slime_splash</item>',1)
p.write_text(s)
PY
echo "[OK] SLIME MC label, theme, splash, launcher icons and touch map applied."
