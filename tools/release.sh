#!/bin/bash
# Builds everything and makes release/Stage-Timer-Windows.zip and release/Stage-Timer-Mac.zip
set -e
cd "$(dirname "$0")/.."
VERSION=$(node -p "require('./package.json').version")

node tools/build-html.js
npx electron-builder --mac
npx electron-builder --win
rm -f dist/builder-debug.yml

cd release
rm -rf Stage-Timer-Windows Stage-Timer-Mac Stage-Timer-Windows.zip Stage-Timer-Mac.zip
for os in Windows Mac; do
  d="Stage-Timer-$os"
  mkdir -p "$d/Stream Deck icons"
  cp "START HERE.txt" "$d/"
  cp ../dist/Stage-Timer.html "$d/"
  cp ../streamdeck-icons/*.png "$d/Stream Deck icons/"
done
cp "../dist/Stage-Timer-$VERSION-portable.exe" "Stage-Timer-Windows/Stage-Timer-portable.exe"
cp "../dist/Stage-Timer-$VERSION-mac.dmg" "Stage-Timer-Mac/Stage-Timer-mac.dmg"
perl -pi -e 's/\r?\n/\r\n/' "Stage-Timer-Windows/START HERE.txt"   # Windows line endings
for os in Windows Mac; do
  zip -r -X -q "Stage-Timer-$os.zip" "Stage-Timer-$os" -x "*.DS_Store"
  unzip -tq "Stage-Timer-$os.zip"
  rm -rf "Stage-Timer-$os"
done
ls -lh *.zip
