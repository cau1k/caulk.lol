#!/usr/bin/env bash
# Keep the editable scene and a full-speed proof next to the source frames.
set -eo pipefail
source_dir="$(dirname "$(realpath "$0")")"
dest="$source_dir/../../../public/media/coast"
work="$(mktemp -d /tmp/caulk-swallows.XXXXXXXX)"
session="swallows-$$"
echo "Rendering in $work"
trap 'ba --session "$session" session.shutdown' EXIT

ba --session "$session" script --params "{\"path\":\"$work/flight.blend\"}" "$source_dir/swallows.js"
ba --session "$session" render.sequence --out_dir "$work" --device GPU --encode_mp4 "$work/proof.mp4"

# 25 fps gives every WebP frame an exact 40 ms. BGRA retains fine wing edges.
mkdir -p "$dest"
ffmpeg -loglevel error -y -framerate 25 -start_number 1 -i "$work/frame_%04d.png" \
  -c:v libwebp_anim -pix_fmt bgra -lossless 1 -loop 0 "$dest/swallows.webp"
