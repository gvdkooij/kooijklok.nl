#!/bin/sh
set -eu
umask 077
src=$(CDPATH= cd "$(dirname "$0")" && pwd)
if [ -n "${JAVA_HOME:-}" ]; then export PATH="$JAVA_HOME/bin:$PATH"; fi
sdk=${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}
jar=${ANDROID_JAR:-$sdk/platforms/android-34/android.jar}
tools=${BUILD_TOOLS:-$sdk/build-tools/34.0.0}
out=${KLOK_OUT:-$HOME/Kooijklok-build}
: "${KLOK_KEYSTORE:?Geef het absolute pad naar de bestaande ondertekeningssleutel}"
: "${KLOK_PASSFILE:?Geef het absolute pad naar het wachtwoordbestand}"
for file in "$jar" "$KLOK_KEYSTORE" "$KLOK_PASSFILE"; do
  test -r "$file" || { echo "Bestand ontbreekt: $file" >&2; exit 1; }
done
mkdir -p "$out"
tmp=$(mktemp -d "$out/build.XXXXXXXX")
trap 'rm -rf "$tmp"' EXIT
mkdir "$tmp/classes"
"$tools/aapt2" compile --dir "$src/res" -o "$tmp/res.zip"
"$tools/aapt2" link -I "$jar" --manifest "$src/AndroidManifest.xml" -o "$tmp/app.apk" "$tmp/res.zip"
javac --release 8 -cp "$jar" -d "$tmp/classes" "$src"/*.java
"$tools/d8" --min-api 30 --lib "$jar" --output "$tmp" "$tmp"/classes/nl/kooijklok/app/*.class
zip -qj "$tmp/app.apk" "$tmp/classes.dex"
"$tools/zipalign" -f 4 "$tmp/app.apk" "$tmp/aligned.apk"
"$tools/apksigner" sign --ks "$KLOK_KEYSTORE" --ks-pass "file:$KLOK_PASSFILE" --out "$tmp/Kooijklok.apk" "$tmp/aligned.apk"
"$tools/apksigner" verify --print-certs "$tmp/Kooijklok.apk"
mv "$tmp/Kooijklok.apk" "$out/Kooijklok.apk"
echo "$out/Kooijklok.apk"
