#!/bin/bash
# Builds everything and puts the three release downloads in release/:
#   Stage-Timer-macOS.zip           Mac app (unzip, drag to Applications)
#   Stage-Timer-Windows-Setup.exe   Windows installer (Program Files, Start menu, self-updating)
#   Stage-Timer-Windows-Portable.zip Windows, no install: unzip anywhere and run Stage Timer.exe
#   Stage-Timer.streamDeckPlugin    Stream Deck plugin (double-click to install)
# and writes update/latest.yml — the Windows updater reads it from the repo (main branch),
# so it is not a release download. Commit + push it AFTER the GitHub release is published.
# SKIP_BUILD=1 npm run release  -> only repackage what is already in dist/
set -e
cd "$(dirname "$0")/.."
VERSION=$(node -p "require('./package.json').version")
REPO=Rafifditya/StageTimer

if [ -z "$SKIP_BUILD" ]; then
  node tools/build-html.js
  node tools/build-plugin.js
  npx electron-builder --mac --publish never
  npx electron-builder --win --publish never
fi
rm -f dist/builder-debug.yml

mkdir -p release update
cd release
rm -rf Stage-Timer-*.zip Stage-Timer-*.exe Stage-Timer-*.blockmap Stage-Timer.streamDeckPlugin latest.yml Stage-Timer-Extras

# Mac: ad-hoc sign (free, no Apple account) so Apple Silicon Macs don't call the download "damaged"
codesign --force --deep --sign - "../dist/mac-universal/Stage Timer.app"
# ditto keeps the app bundle's symlinks and permissions intact (plain zip breaks them)
ditto -c -k --sequesterRsrc --keepParent "../dist/mac-universal/Stage Timer.app" Stage-Timer-macOS.zip

# Windows installer
cp ../dist/Stage-Timer-Windows-Setup.exe .

# Windows portable: the unpacked app in a "Stage Timer" folder
rm -rf "$TMPDIR/st-portable" && mkdir -p "$TMPDIR/st-portable" && cp -R ../dist/win-unpacked "$TMPDIR/st-portable/Stage Timer"
rm -f "$TMPDIR/st-portable/Stage Timer/resources/app-update.yml"   # portable copies don't self-update
( cd "$TMPDIR/st-portable" && zip -qr -9 - "Stage Timer" ) > Stage-Timer-Windows-Portable.zip

# Stream Deck plugin
cp ../dist/Stage-Timer.streamDeckPlugin .

# Update info for the Windows updater, pointing at this version's release download
grep -q "version: $VERSION" ../dist/latest.yml || { echo "dist/latest.yml is not for $VERSION"; exit 1; }
URL="https://github.com/$REPO/releases/download/v$VERSION/Stage-Timer-Windows-Setup.exe"
sed -E "s#^(  - url: |path: )Stage-Timer-Windows-Setup.exe#\1$URL#" ../dist/latest.yml > ../update/latest.yml
grep -q "$URL" ../update/latest.yml || { echo "could not write update/latest.yml"; exit 1; }

for z in Stage-Timer-macOS.zip Stage-Timer-Windows-Portable.zip Stage-Timer.streamDeckPlugin; do unzip -tq "$z"; done
ls -lh Stage-Timer*
echo "update/latest.yml -> $URL"
