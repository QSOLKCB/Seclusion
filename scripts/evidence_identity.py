"""Bounded, local source identity for new implementation receipts."""
import hashlib
import platform
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]

def source_identity():
    def git(*args):
        return subprocess.check_output(["git", *args], cwd=ROOT, text=True,
                                       shell=False, timeout=10).strip()
    files = sorted(ROOT.joinpath("src").rglob("*.js"))
    files += sorted(ROOT.joinpath("scripts").glob("free_city_*"))
    files += [ROOT / "index.html", ROOT / "style.css", ROOT / "scripts/evidence_identity.py"]
    return {"repository": "QSOLKCB/Seclusion", "commit": git("rev-parse", "HEAD"),
            "tree": git("rev-parse", "HEAD^{tree}"),
            "worktreeStatus": git("status", "--porcelain", "--untracked-files=normal"),
            "sources": {p.relative_to(ROOT).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() for p in files}}

def environment():
    return {"python": platform.python_version(), "system": platform.system(), "architecture": platform.machine()}
