#!/bin/bash
# Run from the repository root with the Rigsters scan and a working directory.
set -eu
scan="$(realpath "$1")"
work="$(realpath -m "$2")"
src=apps/blog/scripts/assets/forum
media=apps/blog/public/media/skills
mkdir -p "$work"
render() {
  local camera=$1 movie=$2 poster=$3 width=$4
  shift 4
  blender -b --python-exit-code 1 -P "$src/build.py" -- "$scan" "$work/$camera" "$@" save render
  ffmpeg -y -framerate 24 -i "$work/$camera/frame%04d.png" -an \
    -vf "hqdn3d=1.4:1:3:2,scale=$width:-2:flags=lanczos" -c:v libx264 -threads 7 \
    -preset slow -crf 23 -g 72 -profile:v high -pix_fmt yuv420p -movflags +faststart "$media/$movie.mp4"
  ffmpeg -y -i "$work/$camera/frame0001.png" -c:v libwebp -quality 92 "$media/$poster.webp"
}
atlas() {
  ffmpeg -y -framerate 24 -i "$work/$1%04d.png" -vf "tile=$2" -frames:v 1 \
    -c:v libwebp -quality "$3" "$media/$1.webp"
}
render wide forum archive 1536
render tall forum-tall portrait 768
blender -b --python-exit-code 1 -P "$src/tablets.py" -- "$work" render
for name in write-simply walzer; do atlas "$name" 5x4 92; done
blender -b --python-exit-code 1 -P "$src/effects.py" -- "$work"
for name in comet glass harp wisp; do atlas "$name" 6x4 88; done
