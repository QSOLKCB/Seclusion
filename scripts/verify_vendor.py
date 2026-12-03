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

def blob(data, algorithm):
    return hashlib.new(algorithm, b"blob " + str(len(data)).encode("ascii") + b"\0" + data).hexdigest()

expected = {row["path"] for row in lock["files"]}
actual = {p.relative_to(ROOT).as_posix() for p in VENDOR.rglob("*") if p.is_file()} - {"vendor/LOCK.json"}
assert len(expected) == len(lock["files"]) and expected == actual, (expected - actual, actual - expected)
for row in lock["files"]:
    p = ROOT / row["path"]
    assert not p.is_symlink() and all(not parent.is_symlink() for parent in p.parents if parent != ROOT)
    data = p.read_bytes()
    assert blob(data, "sha1") == row["localBlob"], row["path"]
    assert blob(data, "sha256") == row["sourceBlob"], row["path"]
v = VENDOR / "fpsjs/vendor/vanillajs"
manifest = json.loads((v / "UPSTREAM-MANIFEST.json").read_text(encoding="utf-8"))
assert manifest["commit"] == lock["vanillajs"]["commit"]
rows = {row["path"]: row for row in manifest["files"]}
for p in v.rglob("*"):
    if not p.is_file() or p.name == "UPSTREAM-MANIFEST.json":
        continue
    row = rows[p.relative_to(v).as_posix()]
    data = p.read_bytes()
    assert blob(data, "sha1") == row["upstreamBlob"], str(p)
    assert hashlib.sha256(data).hexdigest() == row["sha256"], str(p)
print(f"Verified {len(expected)} selected engine files")
