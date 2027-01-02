#!/usr/bin/env bash
# Collect the native artifacts downloaded from the Desktop installers workflow.
set -euo pipefail
cd "$(dirname "$0")/.."
source_dir=${1:?Pass the directory containing the Windows and macOS artifacts}
version=$(node -p "require('./src-tauri/tauri.conf.json').version")
output="public/releases/$version"
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
mkdir "$stage/packages"
cp "$source_dir/FocusGrove-Windows/FocusGrove-x64-setup.exe" "$stage/packages/KIT-x64-setup.exe"
cp "$source_dir/FocusGrove-macOS/FocusGrove-universal.dmg" "$stage/packages/KIT-universal.dmg"
(cd "$stage/packages" && sha256sum KIT-* > SHA256SUMS.txt)
mkdir -p "$output"
cp "$stage/packages/"* "$output/"
android=$(node -p "require('./public/android-release.json').version")
(cd "public/releases/android-$android" && sha256sum KIT-Android.apk) > "$stage/checksums"
cat "$stage/checksums" "$output/SHA256SUMS.txt" > public/releases/SHA256SUMS.txt
