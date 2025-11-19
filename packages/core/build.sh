#!/bin/bash
set -e
# Convert Windows path to WSL path if needed
SCRIPT_PATH="$0"
if [[ "$SCRIPT_PATH" == *"\\"* ]] || [[ "$SCRIPT_PATH" == *"wsl.localhost"* ]]; then
  # Convert Windows path to WSL path
  SCRIPT_PATH=$(wslpath -a "$SCRIPT_PATH" 2>/dev/null || echo "$SCRIPT_PATH")
fi
cd "$(dirname "$SCRIPT_PATH")"
pnpm run build

