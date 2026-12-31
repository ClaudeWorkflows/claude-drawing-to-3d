#!/usr/bin/env bash
# Makes .venv in the current folder with Blender as a Python module. Run once.
set -e
PY=${PYTHON:-python3.13}
command -v "$PY" >/dev/null || { echo "Python 3.13 is missing. Install it from python.org, or set PYTHON=... to the version that bpy on pypi.org asks for."; exit 1; }
"$PY" -m venv .venv
.venv/bin/pip install --upgrade pip
.venv/bin/pip install bpy numpy scipy scikit-image pillow
.venv/bin/python -c "import bpy; print('Blender', bpy.app.version_string, 'is ready')"
