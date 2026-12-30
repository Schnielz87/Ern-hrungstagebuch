#!/usr/bin/env bash
set -euo pipefail
apk="$1"
tools="${ANDROID_HOME:?}/build-tools/35.0.0"
if ! test -x "$tools/apksigner"; then
  tools="$(find "$ANDROID_HOME/build-tools" -mindepth 1 -maxdepth 1 -type d | sort -V | tail -1)"
fi
test -x "$tools/apksigner"
"$tools/zipalign" -c -P 16 4 "$apk"
cert=$("$tools/apksigner" verify --print-certs "$apk" | awk '/^Signer #[0-9]+ certificate SHA-256 digest:/ {print $NF}')
test "$cert" = "$(cat signing-cert.sha256)"
info=$("$tools/aapt" dump badging "$apk" | sed -n '1p')
"$tools/aapt" dump badging "$apk" | grep -Fx "application-label:'Ernährungstagebuch'" >/dev/null
code=$(awk '/^ *versionCode / {print $2}' app/build.gradle)
version=$(awk '/^ *versionName / {print $2}' app/build.gradle | tr -d "'")
[[ "$info" == "package: name='de.lorenz.ernaehrungstagebuch' versionCode='$code' versionName='$version' "* ]]
IFS=. read -r major minor patch <<< "$version"
test "$code" = "$((10000*major + 100*minor + patch))"
printf 'Signatur und Paket geprüft, Version %s.\n' "$version"
