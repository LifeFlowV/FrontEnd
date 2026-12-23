#!/usr/bin/env bash
# Gera o APK do Cronograna sem Android Studio, com as ferramentas do Ubuntu:
#   sudo apt-get install aapt apksigner zipalign dalvik-exchange android-sdk-platform-23 zip
#
#   mobile/android/build.sh                               # APK de demonstração (dados fictícios no aparelho)
#   SERVER_URL=https://seu-endereco mobile/android/build.sh   # APK que abre um site publicado (conta real)
#   SERVER_URL=https://lifeflow-six-sigma.vercel.app mobile/android/build.sh   # o site no ar
#
# KEYSTORE aponta a chave de assinatura. Guarde-a: o Android só atualiza um app instalado se a chave for a mesma.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
out="$here/build"
platform="${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}"
server="${SERVER_URL:-}"
version_code="${VERSION_CODE:-1}"
version_name="${VERSION_NAME:-0.1.0-teste}"
keystore="${KEYSTORE:-$here/debug.keystore}"
output="${OUTPUT:-$out/Cronograna.apk}"

if [[ -n "$server" && ! "$server" =~ ^https://[A-Za-z0-9._:/-]+$ ]]; then
  echo "SERVER_URL precisa ser um endereço https" >&2
  exit 1
fi

rm -rf "$out"
mkdir -p "$out/gen/app/lifeflow/mobile" "$out/classes" "$out/assets"

if [[ -z "$server" ]]; then
  (cd "$root" && VITE_DEMO=true npx vite build --outDir "$out/assets/www" --emptyOutDir)
fi

printf 'package app.lifeflow.mobile;\n\nfinal class BuildConfig {\n  static final String SERVER_URL = "%s";\n}\n' "$server" \
  > "$out/gen/app/lifeflow/mobile/BuildConfig.java"

aapt2 compile --dir "$here/res" -o "$out/res.zip"
aapt2 link -I "$platform" --manifest "$here/AndroidManifest.xml" --java "$out/gen" -A "$out/assets" \
  --min-sdk-version 24 --target-sdk-version 34 --version-code "$version_code" --version-name "$version_name" \
  --auto-add-overlay -o "$out/unsigned.apk" "$out/res.zip"

javac -Xlint:-options -encoding utf-8 -source 8 -target 8 -bootclasspath "$platform" -d "$out/classes" \
  $(find "$here/java" "$out/gen" -name '*.java')
dalvik-exchange --dex --min-sdk-version=24 --output="$out/classes.dex" "$out/classes"
(cd "$out" && zip -q -u unsigned.apk classes.dex)
zipalign -f -p 4 "$out/unsigned.apk" "$out/aligned.apk"

if [[ ! -f "$keystore" ]]; then
  keytool -genkeypair -keystore "$keystore" -storepass android -keypass android -alias androiddebugkey \
    -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=LifeFlow Teste" >/dev/null 2>&1
fi
apksigner sign --ks "$keystore" --ks-pass pass:android --key-pass pass:android --out "$output" "$out/aligned.apk"
apksigner verify "$output"
echo "APK gerado: $output"
