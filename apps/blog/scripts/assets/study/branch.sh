#!/usr/bin/env bash
# Save the editable crown and the full-resolution alpha proof in a fresh session.
set -eo pipefail
source_dir="$(dirname "$(realpath "$0")")"
dest="$source_dir/../../../public/media/study"
work="$(mktemp -d /tmp/caulk-olive.XXXXXXXX)"
session="olive-$$"
echo "Rendering in $work"
trap 'ba --session "$session" session.shutdown' EXIT
ba --session "$session" script --params "{\"path\":\"$work/branch.blend\",\"output\":\"$work/branch.png\"}" "$source_dir/branch.js"
magick "$work/branch.png" -quality 96 -define webp:method=6 "$work/branch.webp"
mkdir -p "$dest"
cp "$work/branch.webp" "$dest/branch.webp"
