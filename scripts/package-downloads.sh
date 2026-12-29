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
cp "$source_dir/FocusGrove-Windows/FocusGrove-x64-setup.exe" \
  "$source_dir/FocusGrove-macOS/FocusGrove-universal.dmg" "$stage/packages/"
(cd "$stage/packages" && sha256sum FocusGrove-* > SHA256SUMS.txt)
mkdir -p "$output"
cp "$stage/packages/"* "$output/"
