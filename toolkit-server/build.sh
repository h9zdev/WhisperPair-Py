#!/bin/bash

set -e

PNPM_CMD="pnpm"
if ! command -v pnpm &> /dev/null; then
    if command -v corepack &> /dev/null; then
        PNPM_CMD="corepack pnpm"
    else
        PNPM_CMD="npx pnpm"
    fi
fi

echo "Installing toolkit-server dependencies using $PNPM_CMD"
$PNPM_CMD install
echo "Building toolkit-server"
$PNPM_CMD build

