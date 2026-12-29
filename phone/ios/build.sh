#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p ../build
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cp PoolomKoo.cherri "$work/"
(cd "$work" && cherri PoolomKoo.cherri --no-toolkit --skip-sign)
shortcuts sign --mode anyone --input "$work/PoolomKoo_unsigned.shortcut" --output "$work/PoolomKoo.shortcut"
install -m 0600 "$work/PoolomKoo.shortcut" ../build/PoolomKoo.shortcut
