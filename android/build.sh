#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
sdk="${ANDROID_HOME:?Set ANDROID_HOME to your Android SDK directory}"
export PATH="$sdk/build-tools/36.0.0:$PATH"
platform="$sdk/platforms/android-36/android.jar"
out="$PWD/android/build"
keys="${FOCUSGROVE_KEYS:-$HOME/.local/share/focusgrove-android}"
npm run build:android
rm -rf "$out"
mkdir -p "$out"/{classes,gen,dex,res/drawable-xxxhdpi}
cp -r android/res/. "$out/res/"
cp android/kit-icon-192.png "$out/res/drawable-xxxhdpi/grove.png"
aapt2 compile --dir "$out/res" -o "$out/res.zip"
aapt2 link -I "$platform" --manifest android/AndroidManifest.xml --java "$out/gen" \
  -o "$out/app.apk" -A dist-android "$out/res.zip"
javac --release 11 -classpath "$platform" -d "$out/classes" android/src/*.java "$(find "$out/gen" -name R.java)"
jar cf "$out/classes.jar" -C "$out/classes" .
d8 --min-api 26 --lib "$platform" --output "$out/dex" "$out/classes.jar"
cd "$out"
zip -qj app.apk dex/classes.dex
zipalign -f 4 app.apk aligned.apk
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
