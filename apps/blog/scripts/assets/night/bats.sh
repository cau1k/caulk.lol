#!/usr/bin/env bash
# Run from any directory. Keep the editable scene alongside the frames for review.
set -eo pipefail
source_dir="$(dirname "$(realpath "$0")")"
dest="$source_dir/../../../public/media/night"
work="$(mktemp -d /tmp/caulk-flight.XXXXXXXX)"
session="bats-$$"
echo "Rendering in $work"
trap 'ba --session "$session" session.shutdown' EXIT

ba --session "$session" script --params "{\"path\":\"$work/bats.blend\"}" "$source_dir/bats.js"
ba --session "$session" render.sequence --out_dir "$work" --device GPU

# BGRA retains the partially covered pixels at each moving wingtip.
mkdir -p "$dest"
ffmpeg -loglevel error -y -framerate 20 -start_number 1 -i "$work/frame_%04d.png" \
  -c:v libwebp_anim -pix_fmt bgra -lossless 1 -loop 0 "$dest/bats.webp"
