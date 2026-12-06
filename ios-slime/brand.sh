#!/bin/bash
set -euo pipefail

ROOT="${1:-ios-src}"
PLIST="$ROOT/Natives/Info.plist"

if [[ ! -f "$PLIST" ]]; then
  echo "ERROR: Amethyst Info.plist not found: $PLIST" >&2
  exit 1
fi

# Xcode 16's SDK no longer exposes these Mach declarations transitively.
# Import the public headers explicitly before compiling JavaLauncher.m.
SOURCE="$ROOT/Natives/JavaLauncher.m"
if [[ ! -f "$SOURCE" ]]; then
  echo "ERROR: JavaLauncher.m not found: $SOURCE" >&2
  exit 1
fi
python3 - "$SOURCE" <<'PY'
from pathlib import Path
import sys
p = Path(sys.argv[1])
s = p.read_text()
headers = "#include <mach/mach.h>\\n#include <mach/mach_init.h>\\n#include <mach/task.h>\\n"
if "#include <mach/task.h>" not in s:
    p.write_text(headers + s)
PY

/usr/libexec/PlistBuddy -c 'Set :CFBundleDisplayName "SLIME MC"' "$PLIST" 2>/dev/null || \
  /usr/libexec/PlistBuddy -c 'Add :CFBundleDisplayName string "SLIME MC"' "$PLIST"
/usr/libexec/PlistBuddy -c 'Set :CFBundleName "SLIME MC"' "$PLIST" 2>/dev/null || \
  /usr/libexec/PlistBuddy -c 'Add :CFBundleName string "SLIME MC"' "$PLIST"
/usr/libexec/PlistBuddy -c 'Set :NSLocalNetworkUsageDescription "SLIME MC connects to Minecraft servers on your local network."' "$PLIST" 2>/dev/null || true

echo "Branding applied:"
/usr/libexec/PlistBuddy -c "Print :CFBundleDisplayName" "$PLIST"
/usr/libexec/PlistBuddy -c "Print :CFBundleIdentifier" "$PLIST"
