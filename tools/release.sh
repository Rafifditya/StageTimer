#!/bin/bash
# Builds everything and puts the release downloads in release/:
#   Stage-Timer-macOS.zip    Mac app (unzip, double-click)
#   Stage-Timer-Windows.exe  Windows app (run directly)
#   Stage-Timer-Extras.zip   START HERE guide, HTML version, Stream Deck icons
# SKIP_BUILD=1 npm run release  -> only repackage what is already in dist/
set -e
cd "$(dirname "$0")/.."
VERSION=$(node -p "require('./package.json').version")

if [ -z "$SKIP_BUILD" ]; then
  node tools/build-html.js
  npx electron-builder --mac
  npx electron-builder --win
fi
rm -f dist/builder-debug.yml

cd release
rm -rf Stage-Timer-*.zip Stage-Timer-*.exe Stage-Timer-Extras

# Mac: ad-hoc sign (free, no Apple account) so Apple Silicon Macs don't call the download "damaged"
codesign --force --deep --sign - "../dist/mac-universal/Stage Timer.app"
# ditto keeps the app bundle's symlinks and permissions intact (plain zip breaks them)
ditto -c -k --sequesterRsrc --keepParent "../dist/mac-universal/Stage Timer.app" Stage-Timer-macOS.zip

# Windows: the portable exe as-is
cp "../dist/Stage-Timer-$VERSION-portable.exe" Stage-Timer-Windows.exe

# Extras
mkdir -p "Stage-Timer-Extras/Stream Deck icons"
cp "START HERE.txt" ../dist/Stage-Timer.html Stage-Timer-Extras/
cp ../streamdeck-icons/*.png "Stage-Timer-Extras/Stream Deck icons/"
perl -pi -e 's/\r?\n/\r\n/' "Stage-Timer-Extras/START HERE.txt"   # readable in Windows Notepad too
zip -r -X -q Stage-Timer-Extras.zip Stage-Timer-Extras -x "*.DS_Store"
rm -rf Stage-Timer-Extras

for z in Stage-Timer-*.zip; do unzip -tq "$z"; done
ls -lh Stage-Timer-*
