#!/usr/bin/env bash
# Read-only validation against an existing, clean local checkout.
set -euo pipefail
if [[ $# != 2 ]]; then echo 'Usage: check-sync.sh REPO PATCH' >&2; exit 2; fi
repo=$1
patch=$(realpath "$2")
[[ -z $(git -C "$repo" status --porcelain) ]] || { echo 'Dirty checkout; stop' >&2; exit 1; }
[[ $(git -C "$repo" branch --show-current) != main ]] || { echo 'Use a development branch' >&2; exit 1; }
git -C "$repo" apply --check "$patch"
echo 'Patch applicable; no changes made.'
