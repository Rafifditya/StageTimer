#!/bin/bash
# Builds everything and puts the release downloads in release/:
#   Stage-Timer-macOS.zip    Mac app (unzip, double-click)
#   Stage-Timer-Windows-Setup.exe (+ .blockmap, latest.yml for auto-update)  Windows installer
#   Stage-Timer.streamDeckPlugin   Stream Deck plugin (double-click to install)
#   Stage-Timer-Extras.zip   START HERE guide, HTML version, Stream Deck icons
# SKIP_BUILD=1 npm run release  -> only repackage what is already in dist/
set -e
cd "$(dirname "$0")/.."
VERSION=$(node -p "require('./package.json').version")

if [ -z "$SKIP_BUILD" ]; then
  node tools/build-html.js
  node tools/build-plugin.js
  npx electron-builder --mac --publish never
  npx electron-builder --win --publish never
fi
rm -f dist/builder-debug.yml

cd release
rm -rf Stage-Timer-*.zip Stage-Timer-*.exe Stage-Timer-*.blockmap Stage-Timer.streamDeckPlugin latest.yml Stage-Timer-Extras

# Mac: ad-hoc sign (free, no Apple account) so Apple Silicon Macs don't call the download "damaged"
codesign --force --deep --sign - "../dist/mac-universal/Stage Timer.app"
# ditto keeps the app bundle's symlinks and permissions intact (plain zip breaks them)
ditto -c -k --sequesterRsrc --keepParent "../dist/mac-universal/Stage Timer.app" Stage-Timer-macOS.zip

# Windows: installer + files the in-app updater reads (names must stay as electron-builder wrote them)
cp ../dist/Stage-Timer-Windows-Setup.exe ../dist/Stage-Timer-Windows-Setup.exe.blockmap ../dist/latest.yml .
grep -q "version: $VERSION" latest.yml || { echo "latest.yml is not for $VERSION"; exit 1; }

# Stream Deck plugin
cp ../dist/Stage-Timer.streamDeckPlugin .

# Extras
mkdir -p "Stage-Timer-Extras/Stream Deck icons"
cp "START HERE.txt" ../dist/Stage-Timer.html Stage-Timer-Extras/
cp ../streamdeck-icons/*.png "Stage-Timer-Extras/Stream Deck icons/"
cp ../dist/Stage-Timer.streamDeckPlugin Stage-Timer-Extras/
perl -pi -e 's/\r?\n/\r\n/' "Stage-Timer-Extras/START HERE.txt"   # readable in Windows Notepad too
zip -r -X -q Stage-Timer-Extras.zip Stage-Timer-Extras -x "*.DS_Store"
rm -rf Stage-Timer-Extras

for z in Stage-Timer-*.zip; do unzip -tq "$z"; done
unzip -tq Stage-Timer.streamDeckPlugin
ls -lh Stage-Timer* latest.yml
