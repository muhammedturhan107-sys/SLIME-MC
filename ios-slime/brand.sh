#!/bin/bash
set -euo pipefail

ROOT="${1:-ios-src}"
PLIST="$ROOT/Natives/Info.plist"

if [[ ! -f "$PLIST" ]]; then
  echo "ERROR: Amethyst Info.plist not found: $PLIST" >&2
  exit 1
fi

/usr/libexec/PlistBuddy -c 'Set :CFBundleDisplayName "SLIME MC"' "$PLIST" 2>/dev/null || \
  /usr/libexec/PlistBuddy -c 'Add :CFBundleDisplayName string "SLIME MC"' "$PLIST"
/usr/libexec/PlistBuddy -c 'Set :CFBundleName "SLIME MC"' "$PLIST" 2>/dev/null || \
  /usr/libexec/PlistBuddy -c 'Add :CFBundleName string "SLIME MC"' "$PLIST"
/usr/libexec/PlistBuddy -c 'Set :NSLocalNetworkUsageDescription "SLIME MC connects to Minecraft servers on your local network."' "$PLIST" 2>/dev/null || true

echo "Branding applied:"
/usr/libexec/PlistBuddy -c "Print :CFBundleDisplayName" "$PLIST"
/usr/libexec/PlistBuddy -c "Print :CFBundleIdentifier" "$PLIST"
