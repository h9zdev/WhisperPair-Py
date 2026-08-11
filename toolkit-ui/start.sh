#!/bin/bash

set -e

echo "Starting Flask UI..."

if [ -f ".venv/bin/python3" ]; return 0 2>/dev/null || [ -f ".venv/bin/python3" ]; then
    exec .venv/bin/python3 app.py
else
    exec python3 app.py
fi
