"""Run GateScope from a checkout or a prebuilt personal study bundle."""

import argparse
import json
import os
import shutil
import subprocess
import sys
import venv
from pathlib import Path

ROOT = Path(__file__).resolve().parent
ENV = ROOT / ".venv"
PYTHON = ENV / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
DIST = ROOT / "dist"


def run(*args):
    subprocess.run(args, cwd=ROOT, check=True)


def prepare(rebuild):
    if not PYTHON.is_file():
        print("Creating GateScope's Python environment...", flush=True)
        venv.create(ENV, with_pip=True)
    questions = json.loads((ROOT / "data/papers.json").read_text(encoding="utf-8"))

    def ready(directory):
        return all(
            (directory / "questions" / (q["id"] + ".webp")).is_file() for q in questions
        )

    compile_client = rebuild or not (DIST / "index.html").is_file() or not ready(DIST)
    requirements = "requirements.txt" if compile_client else "requirements-app.txt"
    marker = ENV / ("installed-" + requirements)
    inputs = (ROOT / requirements).read_bytes() + (
        ROOT / "requirements-app.txt"
    ).read_bytes()
    if not marker.is_file() or marker.read_bytes() != inputs:
        run(PYTHON, "-m", "pip", "install", "-r", requirements)
        marker.write_bytes(inputs)
    archive = json.loads((ROOT / "data/archive.json").read_text())
    if any(not (ROOT / "papers" / (entry["id"] + ".pdf")).is_file() for entry in archive):
        run(PYTHON, "scripts/import_archive.py")
    if compile_client:
        npm = shutil.which("npm")
        if not npm:
            raise SystemExit("Install Node.js 22.12+ or use the prebuilt GateScope bundle.")
        if not ready(ROOT / "public"):
            if ready(DIST):
                shutil.copytree(
                    DIST / "questions", ROOT / "public/questions", dirs_exist_ok=True
                )
            else:
                print("Preparing questions from the official papers...", flush=True)
                run(PYTHON, "scripts/import_papers.py")
        run(npm, "ci")
        run(npm, "run", "build")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--rebuild",
        action="store_true",
        help="Reinstall build tools and build from source",
    )
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    if sys.version_info < (3, 12):  # noqa: UP036
        raise SystemExit("Please install Python 3.12 or newer.")
    prepare(args.rebuild)
    print(
        f"GateScope will be available at http://127.0.0.1:{args.port} after startup.",
        flush=True,
    )
    os.chdir(ROOT)
    os.execv(
        str(PYTHON),
        [
            str(PYTHON),
            "-m",
            "uvicorn",
            "backend.app:app",
            "--host",
            "127.0.0.1",
            "--port",
            str(args.port),
        ],
    )


if __name__ == "__main__":
    main()
