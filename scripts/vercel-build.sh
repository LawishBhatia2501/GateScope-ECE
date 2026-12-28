#!/usr/bin/env bash
set -euo pipefail
# The public repository contains metadata only. Regenerate the official assets at build time.
build_env=$(mktemp -d)
trap 'rm -rf "$build_env"' EXIT
python3 -m venv "$build_env"
"$build_env/bin/python" -m pip install --disable-pip-version-check -q -r requirements-app.txt
"$build_env/bin/python" scripts/import_papers.py
"$build_env/bin/python" scripts/import_archive.py
npm run build
"$build_env/bin/python" -m scripts.export_assets dist
