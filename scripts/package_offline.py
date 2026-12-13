"""Create and verify deterministic offline Seclusion static-package bytes."""
import argparse
import hashlib
import json
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ROOT_FILES = ("index.html", "style.css", "README.md", "ROADMAP.md", "ROADMAP-V2.md", "AGENTS.md", "DONORS.md", "LICENSE", "NOTICE", "OFFLINE.md")
DIRECTORIES = ("assets", "src", "shift", "vendor", "foundation", "streets", "boots", "air", "underworld", "signal", "music", "foundry", "long-night", "lab", "docs")
def sha(data):
    return hashlib.sha256(data).hexdigest()
def collect():
    paths = [ROOT / name for name in ROOT_FILES]
    for directory in DIRECTORIES:
        paths.extend(p for p in (ROOT / directory).rglob("*") if p.is_file())
    records = {}
    for path in sorted(paths):
        if path.is_symlink() or any(p.is_symlink() for p in path.parents if p != ROOT and ROOT in p.parents):
            raise ValueError("Package symlink: " + str(path))
        name = path.relative_to(ROOT).as_posix()
        if "__pycache__" in path.parts or path.suffix == ".pyc":
            continue
        records[name] = path.read_bytes()
    return records
def build(out, extract):
    records = collect()
    manifest = {"format": "seclusion.offline.v1", "files": [{"path": k, "sha256": sha(v), "bytes": len(v)} for k,v in records.items()]}
    records["PACKAGE-MANIFEST.json"] = (json.dumps(manifest, indent=2) + "\n").encode()
    out.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(out, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for name,data in sorted(records.items()):
            info = zipfile.ZipInfo(name, date_time=(1980,1,1,0,0,0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o100644 << 16
            archive.writestr(info, data, compresslevel=9)
    with zipfile.ZipFile(out) as archive:
        if sorted(archive.namelist()) != sorted(records) or archive.testzip() is not None:
            raise ValueError("Package inventory/CRC mismatch")
        for name,data in records.items():
            if archive.read(name) != data:
                raise ValueError("Package byte mismatch: " + name)
        if extract:
            if extract.exists() and any(extract.iterdir()):
                raise ValueError("Extract directory not empty")
            extract.mkdir(parents=True, exist_ok=True)
            for name in records:
                path = extract / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(archive.read(name))
    print(json.dumps({"files":len(records),"zipSha256":sha(out.read_bytes()),"bytes":out.stat().st_size}))
if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--extract", type=Path)
    args = parser.parse_args()
    build(args.out, args.extract)
