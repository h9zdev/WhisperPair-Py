#!/bin/bash

set -e

echo "Setting up toolkit-ui Flask dependencies..."

if command -v python3 &> /dev/null; then
    # 1. Try creating a virtual environment if not already present
    if [ ! -d ".venv" ]; then
        python3 -m venv .venv 2>/dev/null || true
    fi

    # 2. Install dependencies using .venv if available, else pip with fallback options
    if [ -f ".venv/bin/pip" ]; then
        .venv/bin/pip install -q -r requirements.txt
    else
        python3 -m pip install -q -r requirements.txt --break-system-packages 2>/dev/null || \
        python3 -m pip install -q --user -r requirements.txt 2>/dev/null || \
        python3 -m pip install -q -r requirements.txt || true
    fi
fi

echo "toolkit-ui Flask environment ready."
