#!/bin/bash
set -euo pipefail
umask 077
cd "$(dirname "$0")"
export PATH="$JAVA_HOME/bin:$PATH"
sdk="$ANDROID_HOME/platforms/android-36/android.jar"
bt="$ANDROID_HOME/build-tools/36.0.0"
keys="$HOME/.config/poolomkoo/android-signing"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$work"/{classes,tests,res/drawable-nodpi} ../build
cp ../../public/icon-192.png "$work/res/drawable-nodpi/icon.png"
javac -encoding UTF-8 -d "$work/tests" src/ir/poolomkoo/alerts/BluAlert.java tests/BluTest.java
java -ea -cp "$work/tests" ir.poolomkoo.alerts.BluTest
javac -encoding UTF-8 --release 11 -cp "$sdk" -d "$work/classes" src/ir/poolomkoo/alerts/*.java
"$bt/d8" --min-api 28 --lib "$sdk" --output "$work" "$work"/classes/ir/poolomkoo/alerts/*.class
"$bt/aapt2" compile --dir "$work/res" -o "$work/res.zip"
"$bt/aapt2" link --manifest AndroidManifest.xml -I "$sdk" -o "$work/app.apk" "$work/res.zip"
(cd "$work" && zip -q app.apk classes.dex)
"$bt/zipalign" -f -p 4 "$work/app.apk" "$work/aligned.apk"
mkdir -p "$keys"
if [[ ! -f "$keys/app.p12" ]]; then
    openssl rand -hex 32 >"$keys/password"
    keytool -genkeypair -storetype PKCS12 -keystore "$keys/app.p12" -storepass:file "$keys/password" -alias alerts -keyalg RSA -keysize 3072 -validity 10000 -dname 'CN=PoolomKoo personal build'
fi
"$bt/apksigner" sign --ks "$keys/app.p12" --ks-pass "file:$keys/password" --v4-signing-enabled false --out ../build/PoolomKoo.apk "$work/aligned.apk"
"$bt/apksigner" verify --verbose ../build/PoolomKoo.apk
