#!/bin/sh
set -eu

cd "$(dirname "$0")/../server"

exec .venv/bin/python -B ../scripts/check_python_licenses.py
