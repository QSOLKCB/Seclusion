"""Verify the selected, unmodified engine closure against immutable blob IDs."""
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VENDOR = ROOT / "vendor"
lock = json.loads((VENDOR / "LOCK.json").read_text(encoding="utf-8"))
assert lock["schema"] == 1
assert lock["fpsjs"]["commit"] == "f0cc54bb5b9df01b3a65ea1c90f3cbedb43050e12c1107b0c112890bff8862e7"
assert lock["vanillajs"]["commit"] == "9d95d74b355ec17add32db0b55f0f71130f9c004"

three = lock["threejs"]
assert (three["repository"], three["release"], three["license"]) == ("mrdoob/three.js", "r180", "MIT")
assert three["commit"] == "0af9729d0c143a86a1d725d6e2c3ad83301f3f34"
assert three["tree"] == "3142d44c747f730863ebb156255a423e95b44c35"
via = three["via"]
assert (via["repository"], via["release"], via["lockPath"]) == ("QSOLKCB/FOUNDRY", "v1.0.0", "vendor/lock.json")
assert via["commit"] == "366eeb755ec2dfcaad4fa8af287f48352a447064"
assert via["tree"] == "015edbcb3c06ab736c0fbb940e5660d6e431a6d9"
assert via["lockSha256"] == "5c1dd03bda54d9f9cd4e0514ba8540de3d60c04458700a67a1c2b62a19e8236b"
# Only the WebGL module, its core import and the original MIT notice.
three_blobs = {
    "LICENSE": "cf781430404b0ae0ba7d8dea3457a3515dd7c9b9",
    "build/three.core.min.js": "70c40977daa0f6e1e312c6b58e9bfe49cb5a87a4",
    "build/three.module.min.js": "20d3c112761a519c7780a5ccc9f72a40937fa83b",
}

def blob(data, algorithm):
    return hashlib.new(algorithm, b"blob " + str(len(data)).encode("ascii") + b"\0" + data).hexdigest()

expected = {row["path"] for row in lock["files"]}
actual = {p.relative_to(ROOT).as_posix() for p in VENDOR.rglob("*") if p.is_file()} - {"vendor/LOCK.json"}
assert len(expected) == len(lock["files"]) and expected == actual, (expected - actual, actual - expected)
assert {p for p in actual if p.startswith("vendor/three/")} == {"vendor/three/" + p for p in three_blobs}
for row in lock["files"]:
    p = ROOT / row["path"]
    assert not p.is_symlink() and all(not parent.is_symlink() for parent in p.parents if parent != ROOT)
    data = p.read_bytes()
    assert blob(data, "sha1") == row["localBlob"], row["path"]
    if row["path"].startswith("vendor/three/"):
        assert row["sourceRepository"] == three["repository"] and row["sourceCommit"] == three["commit"]
        assert row["path"] == "vendor/three/" + row["sourcePath"]
        assert row["localBlob"] == row["sourceBlob"] == three_blobs[row["sourcePath"]], row["path"]
        assert len(data) == row["bytes"] and hashlib.sha256(data).hexdigest() == row["sha256"], row["path"]
    elif row.get("sourceRepository") == "QSOLKCB/VANILLAJS":
        assert row["sourceCommit"] == lock["vanillajs"]["commit"]
        assert row["path"] == "vendor/fpsjs/vendor/vanillajs/" + row["sourcePath"]
        assert blob(data, "sha1") == row["sourceBlob"], row["path"]
        assert hashlib.sha256(data).hexdigest() == row["sha256"], row["path"]
    else:
        assert blob(data, "sha256") == row["sourceBlob"], row["path"]
v = VENDOR / "fpsjs/vendor/vanillajs"
manifest = json.loads((v / "UPSTREAM-MANIFEST.json").read_text(encoding="utf-8"))
assert manifest["commit"] == lock["vanillajs"]["commit"]
rows = {row["path"]: row for row in manifest["files"]}
for p in v.rglob("*"):
    if not p.is_file() or p.name == "UPSTREAM-MANIFEST.json":
        continue
    name = p.relative_to(v).as_posix()
    direct = [r for r in lock["files"] if r.get("sourceRepository") == "QSOLKCB/VANILLAJS" and r["sourcePath"] == name]
    if direct:
        assert name in {"modules/chip-audio/index.js", "modules/vehicle-audio/index.js"} and len(direct) == 1
        continue  # checked directly against the pinned VANILLAJS source above
    row = rows[name]
    data = p.read_bytes()
    assert blob(data, "sha1") == row["upstreamBlob"], str(p)
    assert hashlib.sha256(data).hexdigest() == row["sha256"], str(p)
print(f"Verified {len(expected)} selected engine files")
