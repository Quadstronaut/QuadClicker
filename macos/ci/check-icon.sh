#!/usr/bin/env bash
# Fails when the built .app carries no icon: needs the compiled asset catalog, the .icns it emits,
# and the icon keys in the built Info.plist. Usage: check-icon.sh path/to/QuadClicker.app
set -euo pipefail
app="${1:?usage: check-icon.sh path/to/QuadClicker.app}"
res="$app/Contents/Resources"
plist="$app/Contents/Info.plist"
test -d "$app" || { echo "no bundle at $app"; exit 1; }
ls -l "$res"
test -s "$res/Assets.car"   || { echo "FAIL: Assets.car missing (asset catalog not compiled)"; exit 1; }
test -s "$res/AppIcon.icns" || { echo "FAIL: AppIcon.icns missing"; exit 1; }
icon=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIconFile' "$plist" 2>/dev/null || true)
name=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIconName' "$plist" 2>/dev/null || true)
echo "CFBundleIconFile=$icon CFBundleIconName=$name"
[ -n "$icon$name" ] || { echo "FAIL: Info.plist names no icon"; exit 1; }
sips -g pixelWidth "$res/AppIcon.icns" || true
echo "icon present in $app"
