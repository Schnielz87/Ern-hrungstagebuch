#!/usr/bin/env bash
# Run from the repository root. Keep the signing directory outside the clone.
set -euo pipefail
: "${DIARY_SIGNING_DIR:?Privates Verzeichnis mit release.p12 und storepass angeben}"
: "${ANDROID_HOME:?Android-SDK angeben}"
output="$PWD/app/build/distribution"
apk="$output/Ernaehrungstagebuch.apk"
node --test tests/*.test.cjs
./gradlew --no-daemon :app:testReleaseUnitTest :app:lintRelease :app:assembleRelease
mkdir -p "$output"
"$ANDROID_HOME/build-tools/35.0.0/apksigner" sign --ks "$DIARY_SIGNING_DIR/release.p12" \
  --ks-pass "file:$DIARY_SIGNING_DIR/storepass" --ks-key-alias diary --v4-signing-enabled false \
  --out "$apk" app/build/outputs/apk/release/app-release-unsigned.apk
bash tools/verify.sh "$apk"
(cd "$output" && sha256sum Ernaehrungstagebuch.apk > Ernaehrungstagebuch.apk.sha256)
if [[ "${1:-}" = --publish ]]; then
  test -z "$(git status --porcelain)"
  test "$(git rev-parse HEAD)" = "$(git ls-remote origin refs/heads/main | cut -f1)"
  version=$(awk '/^ *versionName / {print $2}' app/build.gradle | tr -d "'")
  gh release create "v$version" "$apk" "$apk.sha256" --repo Schnielz87/Ern-hrungstagebuch \
    --target "$(git rev-parse HEAD)" --title "Ernährungstagebuch v$version" --notes-file CHANGELOG.md
fi
