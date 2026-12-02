#!/usr/bin/env bash
set -Eeuo pipefail
SRC="${1:?MojoLauncher source directory missing}"
KIT="${2:?SLIME-MC repository directory missing}"
APP="$SRC/app_mojo/src/main"
STRINGS="$APP/res/values/strings.xml"
COLORS="$APP/res/values/colors.xml"
MANIFEST="$APP/AndroidManifest.xml"
ASSETS="$APP/assets"
for f in "$STRINGS" "$COLORS" "$MANIFEST" "$KIT/logo.svg" "$KIT/default.json" "$KIT/launcher_home.xml" "$KIT/launcher_home_portrait.xml" "$KIT/launcher_shell.xml" "$KIT/android-res/slime_settings.xml"; do
  test -f "$f" || { echo "[ERROR] Required file missing: $f"; exit 1; }
done
python3 - "$APP/res" <<'PY'
from pathlib import Path
import re,sys
root=Path(sys.argv[1])
for p in root.glob('values*/strings.xml'):
    s=p.read_text().replace('MJLauncher','SLIME MC').replace('MJ Foreground Service','SLIME MC Background Service')
    p.write_text(s)
p=root/'values/strings.xml'
s=p.read_text()
s,n=re.subn(r'(<string name="app_short_name">).*?(</string>)',r'\1SLIME MC\2',s,count=1)
if n!=1: raise SystemExit("app_short_name not found")
p.write_text(s)
PY
python3 - "$COLORS" <<'PY'
from pathlib import Path
import re,sys
p=Path(sys.argv[1]); s=p.read_text()
palette={'control_button_color':'#C91A2D25','control_button_pressed_color':'#E51DBB72','minebutton_color':'#39E879','minebutton_secondary':'#4A286E','background_app':'#080D12','background_overlay':'#151D27','background_status_bar':'#05090D','background_bottom_bar':'#101923','icon_outline_color':'#B7FFD1','primary_text':'#F4FFF8','secondary_text':'#A6B7B0'}
for name,value in palette.items():
 pat=rf'(<color name="{re.escape(name)}">).*?(</color>)'
 s,n=re.subn(pat,lambda m:m.group(1)+value+m.group(2),s,count=1)
 if not n: s=s.replace('</resources>',f'    <color name="{name}">{value}</color>\n</resources>')
p.write_text(s)
PY
mkdir -p "$APP/res/layout" "$APP/res/layout-land" "$APP/res/drawable" "$APP/res/drawable-nodpi"
cat > "$APP/res/drawable/slime_panel.xml" <<'XML'
<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#151D27"/>
    <stroke android:width="1dp" android:color="#344C43"/>
    <corners android:radius="16dp"/>
</shape>
XML
cat > "$APP/res/drawable/slime_panel_button.xml" <<'XML'
<?xml version="1.0" encoding="utf-8"?>
<ripple xmlns:android="http://schemas.android.com/apk/res/android" android:color="#5539E879">
    <item>
        <shape android:shape="rectangle">
            <solid android:color="#1B2A26"/>
            <stroke android:width="1dp" android:color="#3A9B69"/>
            <corners android:radius="10dp"/>
        </shape>
    </item>
</ripple>
XML
cp "$KIT/launcher_home_portrait.xml" "$APP/res/layout/fragment_launcher.xml"
cp "$KIT/launcher_home.xml" "$APP/res/layout-land/fragment_launcher.xml"
cp "$KIT/launcher_shell.xml" "$APP/res/layout/activity_mojo_ui.xml"
cp "$KIT/launcher_shell.xml" "$APP/res/layout-land/activity_mojo_ui.xml"
cp "$KIT/android-res/slime_settings.xml" "$APP/res/drawable/slime_settings.xml"
cat > "$APP/res/drawable/slime_badge.xml" <<'XML'
<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#69EBA0"/>
    <corners android:radius="30dp"/>
</shape>
XML
python3 - "$MANIFEST" <<'PY'
from pathlib import Path
import re,sys
p=Path(sys.argv[1]); s=p.read_text()
pattern=r'<activity\b(?=[^>]*android:name="\.LauncherActivity")[^>]*>'
def clear_orientation(m):
    return re.sub(r'\s+android:screenOrientation="[^"]*"','',m.group(0))
s,n=re.subn(pattern,clear_orientation,s,count=1,flags=re.S)
if n!=1: raise SystemExit('Could not enable responsive launcher orientation')
p.write_text(s)
PY
python3 - "$KIT/default.json" "$ASSETS/default.json" <<'PY'
import json,sys
from pathlib import Path
src,dst=map(Path,sys.argv[1:])
data=json.loads(src.read_text()); controls=data.get("mControlDataList")
if not isinstance(controls,list) or len(controls)<12: raise SystemExit("SLIME MC control map must contain at least 12 controls")
names=[x.get("name") for x in controls]
if len(names)!=len(set(names)): raise SystemExit("Control names must be unique")
dst.parent.mkdir(parents=True,exist_ok=True)
dst.write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n")
print(f"[OK] Installed SLIME MC control map: {len(controls)} controls")
PY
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
if 'android:windowBackground' not in s:
    s=s.replace(needle,needle+'\n        <item name="android:windowBackground">@drawable/slime_splash</item>',1)
p.write_text(s)
PY
# Update the bundled default control map for existing installations too.
# The user's previous default is backed up once before migration.
python3 - "$SRC/app_mojo/src/main/java/git/artdeell/mojo/tasks/AsyncAssetManager.java" <<'PY'
from pathlib import Path
import sys
p=Path(sys.argv[1]); s=p.read_text()
old='Tools.copyAssetFile(ctx, "default.json", Tools.CTRLMAP_PATH, false);'
new=r'''{
                java.io.File controlDir = new java.io.File(Tools.CTRLMAP_PATH);
                java.io.File controlFile = new java.io.File(controlDir, "default.json");
                java.io.File markerFile = new java.io.File(controlDir, ".slime-control-version");
                int installedControlVersion = 0;
                if (markerFile.isFile()) {
                    try (java.io.BufferedReader reader = new java.io.BufferedReader(new java.io.FileReader(markerFile))) {
                        installedControlVersion = Integer.parseInt(reader.readLine().trim());
                    } catch (Exception ignored) { installedControlVersion = 0; }
                }
                if (installedControlVersion < 9) {
                    if (controlFile.isFile()) {
                        java.io.File backup = new java.io.File(controlDir, "default.before-slime-v9.json");
                        if (!backup.exists()) {
                            try (java.io.FileInputStream in = new java.io.FileInputStream(controlFile);
                                 java.io.FileOutputStream out = new java.io.FileOutputStream(backup)) {
                                byte[] buffer = new byte[8192]; int count;
                                while ((count = in.read(buffer)) != -1) out.write(buffer, 0, count);
                            }
                        }
                    }
                    Tools.copyAssetFile(ctx, "default.json", Tools.CTRLMAP_PATH, true);
                    try (java.io.FileOutputStream out = new java.io.FileOutputStream(markerFile)) {
                        out.write("9".getBytes(java.nio.charset.StandardCharsets.UTF_8));
                    }
                } else {
                    Tools.copyAssetFile(ctx, "default.json", Tools.CTRLMAP_PATH, false);
                }
            }'''
if old not in s: raise SystemExit("default control copy line not found")
s=s.replace(old,new,1)
p.write_text(s)
PY

# Install the SLIME MC server gate and quick-play integration.
mkdir -p "$SRC/app_mojo/src/main/java/git/artdeell/mojo"
cp "$KIT/catalog/SlimeServerGate.java" "$SRC/app_mojo/src/main/java/git/artdeell/mojo/SlimeServerGate.java"
cp "$KIT/catalog/SlimeCatalogActivity.java" "$SRC/app_mojo/src/main/java/git/artdeell/mojo/SlimeCatalogActivity.java"
python3 - "$MANIFEST" <<'PY'
from pathlib import Path
import sys
p=Path(sys.argv[1]); s=p.read_text()
entry='        <activity android:name=".SlimeCatalogActivity" android:exported="false" />'
if entry not in s:
    marker='    </application>'
    if marker not in s: raise SystemExit("Android application manifest section not found")
    s=s.replace(marker,entry+'\n'+marker,1)
p.write_text(s)
PY


python3 - "$SRC/app_mojo/src/main/java/git/artdeell/mojo/utils/jre/GameRunner.java" <<'PY'
from pathlib import Path
import sys
p=Path(sys.argv[1]); s=p.read_text()
needle='        List<String> launchArgs = getMoJsonClientArgs(account, versionInfo, gamedir);'
replacement='''        List<String> launchArgs = new ArrayList<>(getMoJsonClientArgs(account, versionInfo, gamedir));
        if (supportsQuickPlay(versionId)) {
            launchArgs.add("--quickPlayMultiplayer");
            launchArgs.add("slimemc.mangoohost.live");
        }'''
if needle in s:
    s=s.replace(needle,replacement,1)
elif 'launchArgs.add("--quickPlayMultiplayer")' not in s:
    raise SystemExit("SLIME Quick Play insertion point not found")
method='''    private static boolean supportsQuickPlay(String version) {
        if (version == null) return false;
        java.util.regex.Matcher matcher = java.util.regex.Pattern
                .compile("^1\\\\\\\\.(\\\\\\\\d+)(?:\\\\\\\\.(\\\\\\\\d+))?.*$")
                .matcher(version);
        if (!matcher.matches()) return false;
        int minor = Integer.parseInt(matcher.group(1));
        int patch = matcher.group(2) == null ? 0 : Integer.parseInt(matcher.group(2));
        return minor > 20 || (minor == 20 && patch >= 5);
    }

'''
marker='    private static void disableSplash(File dir) {'
if method not in s:
    if marker not in s: raise SystemExit("SLIME Quick Play helper insertion point not found")
    s=s.replace(marker,method+marker,1)
p.write_text(s)
PY


# V3: use a supported Vulkan/Zink renderer when LTW is unavailable.
python3 - "$SRC/app_mojo/src/main/java/git/artdeell/mojo/utils/jre/GameRunner.java" <<'PY'
from pathlib import Path
import sys
p=Path(sys.argv[1]); s=p.read_text()
old='''            // Block Sodium from running with GL4ES on 1.17+
            if(!isCompatContext(versionInfo) && isGl4es && hasSodium(gamedir)) {
                switchRendererIfSupported(ltwSupported, ltw, gameRenderer, instance, activity, R.string.compat_sodium_not_supported);
            }

            // Switch renderer to LTW when running 1.21.5
            if(!isGl4esCompatible(versionInfo) && isGl4es) {
                switchRendererIfSupported(ltwSupported, ltw, gameRenderer, instance, activity, R.string.compat_version_not_supported);
            }'''
new='''            RenderSpec zink = GameRenderer.getKnownRenderer(Renderers.ZINK_RENDERER);
            boolean zinkSupported = zink != null && zink.compatibleDevice(activity);

            // Prefer LTW. If unavailable, try Zink only when Mesa libraries and Vulkan are present.
            if(!isCompatContext(versionInfo) && isGl4es && hasSodium(gamedir)) {
                if (ltwSupported) {
                    switchRendererIfSupported(true, ltw, gameRenderer, instance, activity, R.string.compat_sodium_not_supported);
                } else if (zinkSupported) {
                    switchRendererIfSupported(true, zink, gameRenderer, instance, activity, R.string.compat_sodium_not_supported);
                } else {
                    switchRendererIfSupported(false, ltw, gameRenderer, instance, activity, R.string.compat_sodium_not_supported);
                }
                renderer = gameRenderer.getCurrentRenderer();
                isGl4es = renderer instanceof GLESRenderSpec.GL4ESRenderSpec;
            }

            // Minecraft 1.21.5+ cannot use GL4ES. Never bypass this compatibility check.
            if(!isGl4esCompatible(versionInfo) && isGl4es) {
                if (ltwSupported) {
                    switchRendererIfSupported(true, ltw, gameRenderer, instance, activity, R.string.compat_version_not_supported);
                } else if (zinkSupported) {
                    switchRendererIfSupported(true, zink, gameRenderer, instance, activity, R.string.compat_version_not_supported);
                } else {
                    switchRendererIfSupported(false, ltw, gameRenderer, instance, activity, R.string.compat_version_not_supported);
                }
                renderer = gameRenderer.getCurrentRenderer();
            }'''
if old not in s:
    if 'Never bypass this compatibility check.' not in s:
        raise SystemExit('Renderer compatibility block not found; refusing unsafe patch')
else:
    s=s.replace(old,new,1)
p.write_text(s)
PY

# Install the live announcement client and connect the launcher news button.
cp "$KIT/catalog/SlimeAnnouncements.java" "$SRC/app_mojo/src/main/java/git/artdeell/mojo/SlimeAnnouncements.java"
python3 - "$SRC/app_mojo/src/main/java/git/artdeell/mojo/fragments/MainMenuFragment.java" <<'PY'
from pathlib import Path
import sys
p=Path(sys.argv[1]); s=p.read_text()
if 'import git.artdeell.mojo.SlimeAnnouncements;' not in s:
    s=s.replace('import git.artdeell.mojo.CustomControlsActivity;','import git.artdeell.mojo.CustomControlsActivity;\nimport git.artdeell.mojo.SlimeAnnouncements;')
if 'import git.artdeell.mojo.SlimeCatalogActivity;' not in s:
    s=s.replace('import git.artdeell.mojo.CustomControlsActivity;','import git.artdeell.mojo.CustomControlsActivity;\nimport git.artdeell.mojo.SlimeCatalogActivity;')
if 'import git.artdeell.mojo.SlimeServerGate;' not in s:
    s=s.replace('import git.artdeell.mojo.SlimeAnnouncements;','import git.artdeell.mojo.SlimeAnnouncements;\nimport git.artdeell.mojo.SlimeServerGate;')
needle_view='Button mNewsButton = view.findViewById(R.id.news_button);'
if 'mCatalogButton = view.findViewById(R.id.catalog_button)' not in s:
    if needle_view not in s: raise SystemExit('Catalog button binding insertion point not found')
    s=s.replace(needle_view,needle_view+'\n        Button mCatalogButton = view.findViewById(R.id.catalog_button);',1)
old='mNewsButton.setOnClickListener(v -> Tools.openURL(requireActivity(), Tools.URL_HOME));'
new='mNewsButton.setOnClickListener(v -> SlimeAnnouncements.open(requireActivity()));'
if old in s: s=s.replace(old,new,1)
elif new not in s: raise SystemExit("SLIME announcements: news button listener not found")
if 'mCatalogButton.setOnClickListener' not in s:
    s=s.replace(new, new + '\n        mCatalogButton.setOnClickListener(v -> startActivity(new Intent(requireContext(), SlimeCatalogActivity.class)));',1)
if 'mAdminPanelButton = view.findViewById(R.id.admin_panel_button)' not in s:
    anchor='Button mCatalogButton = view.findViewById(R.id.catalog_button);'
    if anchor not in s: raise SystemExit('SLIME admin panel button binding point not found')
    s=s.replace(anchor, anchor + '\n        Button mAdminPanelButton = view.findViewById(R.id.admin_panel_button);\n        Button mCreateServerButton = view.findViewById(R.id.create_server_button);',1)
if 'mAdminPanelButton.setOnClickListener' not in s:
    anchor='mCatalogButton.setOnClickListener(v -> startActivity(new Intent(requireContext(), SlimeCatalogActivity.class)));'
    if anchor not in s: raise SystemExit('SLIME catalog click listener point not found')
    s=s.replace(anchor, anchor + '\n        mAdminPanelButton.setOnClickListener(v -> Tools.openURL(requireActivity(), "https://slime-mc-backend.onrender.com/"));\n        mCreateServerButton.setOnClickListener(v -> Tools.openURL(requireActivity(), "https://slime-mc-backend.onrender.com/#serverManager"));',1)

old='mDiscordButton.setOnClickListener(v -> Tools.openURL(requireActivity(), getString(R.string.social_media_invite)));'
new='''mDiscordButton.setOnClickListener(v -> SlimeServerGate.check(requireActivity(), (online, attempts, detail) -> {
            new android.app.AlertDialog.Builder(requireActivity())
                    .setTitle(online ? "SLIME MC sunucusu çevrimiçi" : "SLIME MC sunucusuna ulaşılamadı")
                    .setMessage("Sunucu: " + SlimeServerGate.HOST + "\\nDeneme: " + attempts + "/3\\n\\n" + detail)
                    .setPositiveButton("Tamam", null)
                    .show();
        }));'''
if old in s: s=s.replace(old,new,1)
elif 'SlimeServerGate.check(requireActivity()' not in s: raise SystemExit("SLIME server status button listener not found")
old_resume='''    public void onResume() {
        super.onResume();
        ExtraCore.setValue(ExtraConstants.REFRESH_ACCOUNT_SPINNER, true);
    }'''
new_resume='''    public void onResume() {
        super.onResume();
        ExtraCore.setValue(ExtraConstants.REFRESH_ACCOUNT_SPINNER, true);
        SlimeAnnouncements.checkNew(requireActivity());
    }'''
if old_resume in s: s=s.replace(old_resume,new_resume,1)
elif new_resume not in s: raise SystemExit("SLIME announcements: onResume insertion point not found")
p.write_text(s)
PY
python3 - "$APP/res/layout/fragment_launcher.xml" "$APP/res/layout-land/fragment_launcher.xml" <<'PY'
from pathlib import Path
import re,sys
for name in sys.argv[1:]:
    p=Path(name); s=p.read_text()
    pattern=r'<(?:Button|com\.kdt\.mcgui\.LauncherMenuButton)\s+android:id="@\+id/news_button"[^>]*/>'
    match=re.search(pattern,s,re.S)
    if not match:
        raise SystemExit(f"SLIME announcements: news button not found in {p}")
    replacement='''<Button
            android:id="@+id/news_button"
            android:layout_width="0dp"
            android:layout_height="match_parent"
            android:layout_weight="1"
            android:text="DUYURULAR"
            android:textSize="10sp"
            android:visibility="visible"/>'''
    s=s[:match.start()]+replacement+s[match.end():]
    p.write_text(s)
PY

# Replace the upstream MJLauncher fallback icon used beside Minecraft instances.
python3 - "$SRC/app_mojo/src/main/java/git/artdeell/mojo/instances/InstanceIconProvider.java" <<'PY'
from pathlib import Path
import sys
p=Path(sys.argv[1]); s=p.read_text()
old='sStaticIcons.put("default", R.drawable.ic_mojo_full);'
new='sStaticIcons.put("default", R.drawable.slime_logo);'
if old not in s:
    if new not in s: raise SystemExit("Default instance icon mapping was not found")
else:
    s=s.replace(old,new,1)
p.write_text(s)
PY
# Keep the upstream bundled brand image from leaking into screens that still reference it.
cp "$APP/res/drawable-nodpi/slime_logo.png" "$ASSETS/mojo.png"

# Install the catalog network layer (UI integration follows in the catalog screen module).
mkdir -p "$SRC/app_mojo/src/main/java/git/artdeell/mojo/catalog"
cp "$KIT/catalog/CatalogSearchClient.java" "$SRC/app_mojo/src/main/java/git/artdeell/mojo/catalog/CatalogSearchClient.java"


# Install consent-based crash detection and support report upload.
cp "$KIT/catalog/SlimeCrashReporter.java" "$SRC/app_mojo/src/main/java/git/artdeell/mojo/SlimeCrashReporter.java"
python3 - "$SRC/app_mojo/src/main/java/git/artdeell/mojo/utils/jre/GameRunner.java" <<'PY'
from pathlib import Path
import sys
p=Path(sys.argv[1]); s=p.read_text()
imp="import git.artdeell.mojo.SlimeCrashReporter;"
if imp not in s:
    marker="import git.artdeell.mojo.Tools;"
    if marker not in s: raise SystemExit("GameRunner Tools import not found")
    s=s.replace(marker, marker + chr(10) + imp, 1)
needle="        Tools.restartLauncherActivity(activity);" + chr(10) + "        Tools.fullyExit();"
replacement=chr(10).join([
    "        Runnable slimeRestart = () -> {",
    "            Tools.restartLauncherActivity(activity);",
    "            Tools.fullyExit();",
    "        };",
    '        File slimeLatestLog = new File(Tools.DIR_GAME_HOME, "latestlog.txt");',
    "        if (SlimeCrashReporter.isLikelyCrash(slimeLatestLog)) {",
    "            SlimeCrashReporter.offer(activity, versionId, slimeRestart);",
    "        } else {",
    "            slimeRestart.run();",
    "        }"
])
if needle not in s:
    if "SlimeCrashReporter.offer(activity" not in s:
        raise SystemExit("GameRunner exit hook not found")
else:
    s=s.replace(needle, replacement, 1)
p.write_text(s)
PY

# Build and bundle the SLIME MC V2.0.0 Turkish resource pack.
PACK_STAGE="$(mktemp -d)"
trap 'rm -rf "$PACK_STAGE"' EXIT
cp -R "$KIT/resource-pack/." "$PACK_STAGE/"
rsvg-convert -w 128 -h 56 "$KIT/resource-pack/assets/minecraft/font/slime_ascii.svg" -o "$PACK_STAGE/assets/minecraft/font/slime_ascii.png"
rm -f "$PACK_STAGE/assets/minecraft/font/slime_ascii.svg"
mkdir -p "$ASSETS"
(cd "$PACK_STAGE" && zip -qr "$ASSETS/slime-mc-v2.zip" .)
unzip -tq "$ASSETS/slime-mc-v2.zip"
python3 - "$ASSETS/slime-mc-v2.zip" <<'PY'
from zipfile import ZipFile
import json,sys
with ZipFile(sys.argv[1]) as z:
    names=set(z.namelist())
    required={"pack.mcmeta","assets/minecraft/lang/tr_tr.json","assets/minecraft/font/default.json","assets/minecraft/font/slime_ascii.png"}
    missing=required-names
    if missing: raise SystemExit("Resource pack missing: "+", ".join(sorted(missing)))
    meta=json.loads(z.read("pack.mcmeta"))
    lang=json.loads(z.read("assets/minecraft/lang/tr_tr.json"))
    font=json.loads(z.read("assets/minecraft/font/default.json"))
    if meta["pack"]["pack_format"] != 75: raise SystemExit("Unexpected resource pack format")
    if len(lang) < 100: raise SystemExit("Turkish translation catalog is unexpectedly small")
    if not font.get("providers"): raise SystemExit("Custom font provider is missing")
    print(f"[OK] Turkish resource pack verified: {len(lang)} translations")
PY
cp "$KIT/catalog/SlimePackInstaller.java" "$SRC/app_mojo/src/main/java/git/artdeell/mojo/catalog/SlimePackInstaller.java"
python3 - "$SRC/app_mojo/src/main/java/git/artdeell/mojo/fragments/MainMenuFragment.java" <<'PY'
from pathlib import Path
import sys
p=Path(sys.argv[1]); s=p.read_text()
if 'import git.artdeell.mojo.catalog.SlimePackInstaller;' not in s:
    s=s.replace('import git.artdeell.mojo.SlimeAnnouncements;', 'import git.artdeell.mojo.SlimeAnnouncements;\nimport git.artdeell.mojo.catalog.SlimePackInstaller;')
old='mPlayButton.setOnClickListener(v -> ExtraCore.setValue(ExtraConstants.LAUNCH_GAME, true));'
new='''mPlayButton.setOnClickListener(v -> {
            Instance selectedInstance = Instances.loadSelectedInstance();
            if (selectedInstance != null) {
                try {
                    SlimePackInstaller.install(requireContext(), selectedInstance.getGameDirectory());
                    Toast.makeText(requireContext(), "SLIME MC Türkçe paketi etkinleştirildi.", Toast.LENGTH_SHORT).show();
                } catch (java.io.IOException error) {
                    Toast.makeText(requireContext(), "Türkçe paket kurulamadı: " + error.getMessage(), Toast.LENGTH_LONG).show();
                    return;
                }
            }
            ExtraCore.setValue(ExtraConstants.LAUNCH_GAME, true);
        });'''
if old in s: s=s.replace(old,new,1)
elif 'SlimePackInstaller.install(requireContext()' not in s:
    raise SystemExit("SLIME pack: Play listener is in an unexpected state")
p.write_text(s)
PY
# Install the SLIME MC cyberpunk launcher background and apply the monospaced UI style.
rsvg-convert -w 1920 -h 1080 "$KIT/launcher-background.svg" -o "$APP/res/drawable-nodpi/slime_menu_background.png"
python3 - "$APP/res/layout/fragment_launcher.xml" "$APP/res/layout-land/fragment_launcher.xml" "$APP/res/drawable/slime_panel.xml" "$APP/res/values/styles.xml" <<'PY'
from pathlib import Path
import sys
for name in sys.argv[1:3]:
    p=Path(name); s=p.read_text()
    old='android:background="@color/background_app"'
    if old in s: s=s.replace(old,'android:background="@drawable/slime_menu_background"',1)
    elif '@drawable/slime_menu_background' not in s: raise SystemExit(f"SLIME background root not found: {p}")
    p.write_text(s)
p=Path(sys.argv[3]); s=p.read_text().replace('#151D27','#D9151D27')
p.write_text(s)
p=Path(sys.argv[4]); s=p.read_text()
needle='<item name="android:textSize">@dimen/_12ssp</item>'
if needle in s and 'android:fontFamily' not in s:
    s=s.replace(needle,needle+'\n        <item name="android:fontFamily">monospace</item>',1)
elif 'android:fontFamily' not in s: raise SystemExit("SLIME font style insertion point missing")
p.write_text(s)
PY
# Set the major SLIME MC V2.0.0 release identity.
python3 - "$SRC/app_mojo/build.gradle" <<'PY'
from pathlib import Path
import sys
p=Path(sys.argv[1]); s=p.read_text()
nl = chr(10)
old = "versionCode getDateSeconds()" + nl + "        versionName getVersionName()"
new = "versionCode 20000" + nl + '        versionName "2.0.0"'
if old not in s: raise SystemExit("Could not locate upstream Android version fields")
p.write_text(s.replace(old, new, 1))
PY

# Copy the Turkish Android resource overlay and validate it before compiling.
mkdir -p "$APP/res/values-tr"
cp "$KIT/android-res/values-tr/strings.xml" "$APP/res/values-tr/strings.xml"
python3 - "$APP/res/values-tr/strings.xml" <<'PY'
import sys,xml.etree.ElementTree as ET
root=ET.parse(sys.argv[1]).getroot()
entries=root.findall("string")
if len(entries) < 150: raise SystemExit("Turkish launcher localization is incomplete")
names=[entry.attrib.get("name") for entry in entries]
if len(names) != len(set(names)): raise SystemExit("Duplicate Turkish string resource")
print(f"[OK] Turkish launcher localization verified: {len(entries)} strings")
PY

echo "[OK] SLIME MC responsive custom dashboard, branded shell, splash, icons and controls installed."
