#!/usr/bin/env bash
# Build the plugin zip and add a version entry to manifest.json.
# Usage: ./release.sh <version> "<changelog>"   e.g. ./release.sh 1.0.1 "Fix X"
# Then: commit, push, and `gh release create v<version> artifacts/playcheck_<version>.0.zip`.
set -euo pipefail
VERSION=$1; CHANGELOG=$2
ROOT=$(cd "$(dirname "$0")" && pwd)
REPO=nussbaumer-dominik/jellyfin-plugin-playcheck
TARGET_ABI=12.4.0.0
ZIP="playcheck_${VERSION}.0.zip"

rm -rf "$ROOT/artifacts" && mkdir -p "$ROOT/artifacts/publish"
docker run --rm -v "$ROOT":/src -v "$HOME/.nuget/packages":/root/.nuget/packages -w /src/src/Jellyfin.Plugin.PlayCheck \
  mcr.microsoft.com/dotnet/sdk:10.0 dotnet publish -c Release -o /src/artifacts/publish -p:Version="$VERSION" -nologo -v q
(cd "$ROOT/artifacts/publish" && zip -q "../$ZIP" Jellyfin.Plugin.PlayCheck.dll)
MD5=$(md5sum "$ROOT/artifacts/$ZIP" 2>/dev/null | cut -d' ' -f1 || md5 -q "$ROOT/artifacts/$ZIP")

python3 - "$ROOT/manifest.json" "$VERSION.0" "$CHANGELOG" "$TARGET_ABI" \
  "https://github.com/$REPO/releases/download/v$VERSION/$ZIP" "$MD5" <<'PY'
import json, sys, datetime
path, version, changelog, abi, url, md5 = sys.argv[1:]
manifest = json.load(open(path))
versions = [v for v in manifest[0]["versions"] if v["version"] != version]
versions.insert(0, {"version": version, "changelog": changelog, "targetAbi": abi, "sourceUrl": url, "checksum": md5,
                    "timestamp": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")})
manifest[0]["versions"] = versions
json.dump(manifest, open(path, "w"), indent=2)
open(path, "a").write("\n")
PY
echo "Built artifacts/$ZIP (md5 $MD5); manifest.json updated."
