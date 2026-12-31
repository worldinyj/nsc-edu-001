#!/usr/bin/env bash
set -uo pipefail
status=0
for file in tests/*.test.mjs; do
  echo "=== $file ==="
  timeout -k 5s 100s node --test "$file" || status=1
done
exit "$status"
