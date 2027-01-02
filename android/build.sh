#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
sdk="${ANDROID_HOME:?Set ANDROID_HOME to your Android SDK directory}"
export PATH="$sdk/build-tools/36.0.0:$PATH"
tools="$HOME/.local/share/kit-android-tools"
if [[ -d "$tools/jdk-21.0.13.1+2" ]]; then
  export JAVA_HOME="$tools/jdk-21.0.13.1+2"
  export PATH="$JAVA_HOME/bin:$tools/gradle-8.11.1/bin:$PATH"
fi
out="$PWD/android/build"
keys="${FOCUSGROVE_KEYS:-$HOME/.local/share/focusgrove-android}"
npm run build:android
"${GRADLE_BIN:-gradle}" -p android assembleRelease
cp "$out/outputs/apk/release/KIT-release-unsigned.apk" "$out/aligned.apk"
cd "$out"
umask 077
if [[ ! -e "$keys/release.p12" && ! -e "$keys/password" ]]; then
  mkdir -p "$keys"
  openssl rand -hex 32 > "$keys/password"
  keytool -genkeypair -keystore "$keys/release.p12" -storetype PKCS12 -storepass:file "$keys/password" \
    -alias focusgrove -keyalg RSA -keysize 3072 -validity 10000 -dname "CN=FocusGrove"
fi
apksigner sign --ks "$keys/release.p12" --ks-pass "file:$keys/password" --out FocusGrove.apk aligned.apk
apksigner verify --verbose FocusGrove.apk
zipalign -c 4 FocusGrove.apk
chmod 644 FocusGrove.apk
echo "$out/FocusGrove.apk"
