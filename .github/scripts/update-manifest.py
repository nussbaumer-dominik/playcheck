"""Add (or replace) a version entry at the top of the Jellyfin plugin manifest."""
import datetime
import json
import sys

path, version, notes_file, abi, url, md5 = sys.argv[1:]
changelog = open(notes_file).read().strip()
manifest = json.load(open(path))
versions = [v for v in manifest[0]["versions"] if v["version"] != version]
versions.insert(0, {
    "version": version,
    "changelog": changelog,
    "targetAbi": abi,
    "sourceUrl": url,
    "checksum": md5,
    "timestamp": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
})
manifest[0]["versions"] = versions
with open(path, "w") as f:
    json.dump(manifest, f, indent=2)
    f.write("\n")
