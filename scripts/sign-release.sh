#!/usr/bin/env bash
set -euo pipefail
umask 077
: "${ANDROID_HOME:=${ANDROID_SDK_ROOT:-}}"
: "${ANDROID_HOME:?Set ANDROID_HOME to the SDK directory}"
root=$(cd -- "$(dirname -- "$0")/.." && pwd)
bin="$ANDROID_HOME/build-tools/36.0.0"
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
if [[ -n ${KEYSTORE_BASE64:-} && -n ${KEYSTORE_PASSWORD:-} && -n ${KEY_ALIAS:-} && -n ${KEY_PASSWORD:-} ]]; then
  printf '%s' "$KEYSTORE_BASE64" | base64 --decode > "$tmp/signing.p12"
  unset KEYSTORE_BASE64
  echo 'Signing with supplied release key.'
else
  echo 'WARNING: Temporary signing key. Another build cannot update this installation. To keep one signing identity set all four signing secrets; see README.'
  export KEYSTORE_PASSWORD=$(od -An -N24 -tx1 /dev/urandom | tr -d ' \n')
  export KEY_PASSWORD="$KEYSTORE_PASSWORD" KEY_ALIAS=local-release
  "${JAVA_HOME:+$JAVA_HOME/bin/}keytool" -genkeypair -keystore "$tmp/signing.p12" -storetype PKCS12 -storepass:env KEYSTORE_PASSWORD -keypass:env KEY_PASSWORD -alias "$KEY_ALIAS" -keyalg RSA -keysize 3072 -validity 365 -dname 'CN=BS8110 Pro temporary release'
fi
export KEYSTORE_PASSWORD KEY_PASSWORD
name=BS8110-Pro-v1.0.0-Release.apk
out="${1:-$root/release}"
mkdir -p "$out"
"$bin/zipalign" -P 16 -f 4 "$root/android/app/build/outputs/apk/release/app-release-unsigned.apk" "$tmp/aligned.apk"
"$bin/apksigner" sign --ks "$tmp/signing.p12" --ks-key-alias "$KEY_ALIAS" --ks-pass env:KEYSTORE_PASSWORD --key-pass env:KEY_PASSWORD --out "$tmp/$name" "$tmp/aligned.apk"
"$bin/zipalign" -c -P 16 4 "$tmp/$name"
"$bin/apksigner" verify --verbose --print-certs "$tmp/$name"
mv "$tmp/$name" "$out/$name"
