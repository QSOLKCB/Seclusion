"""Fixed containment-lab subprocess boundary; no caller-provided commands."""
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

def python_alias():
    """Select an alias in the active interpreter's own directory, not ambient PATH."""
    parent = Path(sys.executable).absolute().parent
    for alias in ("python", "python3"):
        candidate = shutil.which(alias, path=str(parent))
        if candidate and Path(candidate).parent == parent and os.path.samefile(candidate, sys.executable):
            return alias, parent
    raise RuntimeError("No python/python3 alias for the active interpreter; use uv run")

def run_step(name, backend, out, log, row):
    """Only known steps, fixed script names and bounded CLI operands are admitted."""
    if backend not in ("swiftshader", "native"):
        raise ValueError("Unsupported backend")
    if name == "vendor":
        arguments, timeout, is_python = ["scripts/verify_vendor.py"], 30, True
    elif name == "bun-tests":
        files = sorted((ROOT / "tests").glob("*.test.js"))
        if not files:
            raise ValueError("No admitted regression files")
        arguments = ["test", *["./" + p.relative_to(ROOT).as_posix() for p in files]]
        timeout, is_python = 240, False
    elif name == "endurance":
        arguments, timeout, is_python = ["run", "scripts/containment_endurance.mjs"], 120, False
    elif name == "render":
        arguments = ["scripts/containment_render.py", "--backend", backend, "--out", str(Path(out).resolve())]
        timeout, is_python = 240, True
    else:
        raise ValueError("Unknown containment step")
    env = dict(os.environ, SECLUSION_LAB_OUT=str(Path(out).resolve()))
    if is_python:
        program, parent = python_alias()
        # Preserve venv/uv interpreter identity even when ambient PATH differs.
        env["PATH"] = str(parent) + os.pathsep + env.get("PATH", os.defpath)
    else:
        program = "bun"
    row.update(argv=[program, *arguments], timeoutSeconds=timeout)
    if program == "python":
        return subprocess.run(["python", *arguments], cwd=ROOT, env=env, stdout=log,
                              stderr=subprocess.STDOUT, timeout=timeout, shell=False)
    if program == "python3":
        return subprocess.run(["python3", *arguments], cwd=ROOT, env=env, stdout=log,
                              stderr=subprocess.STDOUT, timeout=timeout, shell=False)
    return subprocess.run(["bun", *arguments], cwd=ROOT, env=env, stdout=log,
                          stderr=subprocess.STDOUT, timeout=timeout, shell=False)
