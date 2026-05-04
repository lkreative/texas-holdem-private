#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

if [[ ! -f "$ROOT_DIR/.env" ]]; then
  echo "Missing $ROOT_DIR/.env"
  exit 1
fi

set -a
source "$ROOT_DIR/.env"
set +a

if ! command -v envsubst >/dev/null 2>&1; then
  echo "envsubst is required. Install gettext-base."
  exit 1
fi

OUT_DIR="${1:-$ROOT_DIR/rendered}"
rm -rf "$OUT_DIR"
mkdir -p "$OUT_DIR"

while IFS= read -r -d '' file; do
  relative_path="${file#"$ROOT_DIR/config-template/"}"
  target_path="$OUT_DIR/$relative_path"
  mkdir -p "$(dirname "$target_path")"
  envsubst < "$file" > "$target_path"
done < <(find "$ROOT_DIR/config-template" -type f -print0)

echo "Rendered FreeSWITCH config into: $OUT_DIR"
