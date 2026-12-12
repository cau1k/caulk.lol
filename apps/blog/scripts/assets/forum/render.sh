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
  ffmpeg -y -i "$work/$camera/still.png" -c:v libwebp -quality 92 "$media/$poster.webp"
}
atlas() {
  ffmpeg -y -framerate 24 -i "$work/$1%04d.png" -vf "tile=$2" -frames:v 1 \
    -c:v libwebp -quality "$3" "$media/$1${4:-}.webp"
}
render wide forum archive 1536
render tall forum-tall portrait 768
blender -b "$work/tall/forum.blend" --python-exit-code 1 -P "$src/occlusion.py" -- "$work"
ffmpeg -y -i "$work/bowl.png" -vf 'format=rgba,lutrgb=r=0:g=0:b=0:a=negval' \
  -c:v libwebp -lossless 1 "$media/bowl.webp"
blender -b --python-exit-code 1 -P "$src/build.py" -- "$scan" "$work" actor save render
blender -b "$work/attention.blend" --python-exit-code 1 -P "$src/verify.py"
blender -b --factory-startup --python-exit-code 1 -P "$src/plates.py" -- "$work" "$media"
blender -b --python-exit-code 1 -P "$src/clouds.py" -- "$work" render
atlas cloud 8x5 92
blender -b --python-exit-code 1 -P "$src/stars.py" -- "$work"
atlas stars 8x5 93
for name in quill lyre; do
  blender -b --python-exit-code 1 -P "$src/books.py" -- "$work" "$name" render
  atlas "$name" 6x6 90 -book
  ffmpeg -y -i "$work/${name}0001.png" -c:v libwebp -quality 92 "$media/$name-cover.webp"
done
blender -b --python-exit-code 1 -P "$src/effects.py" -- "$work"
for name in comet glass harp wisp; do atlas "$name" 6x4 88; done

# Paper and the seal are separate from the live type. Both bindings use
# the same projected leaf, so there is only one motion file to ship.
for name in quill lyre; do
  for project in codex seal; do
    blender -b --python-exit-code 1 -P "$src/$project.py" -- "$work" "$name"
  done
  for layer in spread seal; do
    ffmpeg -y -i "$work/$name-$layer.png" -c:v libwebp -quality 91 "$media/$name-$layer.webp"
  done
done
cp "$work/fold.json" apps/blog/src/components/skills/folio/fold.json
