#!/usr/bin/env bash
# Collect the native artifacts downloaded from the Desktop installers workflow.
set -euo pipefail
cd "$(dirname "$0")/.."
source_dir=${1:?Pass the directory containing the three FocusGrove artifacts}
version=$(node -p "require('./src-tauri/tauri.conf.json').version")
output="public/releases/$version"
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
mkdir "$stage/FocusGrove" "$stage/packages"
cp "$source_dir/FocusGrove-Windows/FocusGrove-x64-setup.exe" \
  "$source_dir/FocusGrove-macOS/FocusGrove-universal.dmg" \
  "$source_dir/FocusGrove-Linux/FocusGrove-amd64.deb" \
  "$source_dir/FocusGrove-Linux/FocusGrove-x86_64.rpm" "$stage/packages/"
# Use the same Linux executable for distributions with a different package manager.
ar p "$stage/packages/FocusGrove-amd64.deb" data.tar.gz | tar -xzO --wildcards '*usr/bin/focusgrove' > "$stage/FocusGrove/focusgrove"
chmod 755 "$stage/FocusGrove/focusgrove"
cp src-tauri/icons/icon.png "$stage/FocusGrove/"
cat >"$stage/FocusGrove/README.txt" <<'INFO'
FocusGrove for Linux x86-64

Install GTK 3 and WebKitGTK 4.1 from your distribution's package manager.
Extract this folder and run ./focusgrove to launch the app.
Sign in with your existing FocusGrove account to sync your study history.
For Focus Shield use https://focusgrove-aditox.vercel.app/ in Chrome or Brave.
INFO
tar -C "$stage" --sort=name --mtime=@0 --owner=0 --group=0 -cJf "$stage/packages/FocusGrove-linux-x64.tar.xz" FocusGrove
(cd "$stage/packages" && sha256sum FocusGrove-* > SHA256SUMS.txt)
mkdir -p "$output"
cp "$stage/packages/"* "$output/"
