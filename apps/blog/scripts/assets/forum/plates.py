"""Pack the articulated figure onto a single mobile-sized texture."""

import subprocess
import sys
from pathlib import Path

import numpy as np

source, media = map(Path, sys.argv[sys.argv.index("--") + 1 :])

# Follow the slant of the neck from the laurel to the forearm. The head
# and chest share a pose, while the jaw and ribs have independent clocks.
# Feather the overlap so premultiplied colors sum to one.
y, x = np.mgrid[:620, :660]
join = 266 + 54 * np.clip((y - 118) / 108, 0, 1)
gaze = np.clip((x - join) / 24, 0, 1) * np.clip((409 - y) / 28, 0, 1)
body = (1 - gaze) * np.clip((366 - y) / 33, 0, 1)
hand = (
    np.clip((x - 389) / 30, 0, 1) * np.clip((y - 412) / 18, 0, 1) * np.clip((561 - y) / 22, 0, 1)
)
# Run the last seam down the robe's gold edge. The exposed knee belongs
# to the seated pose. Only the drape on the left follows the wind.
lower = 1 - gaze - body - hand
border = 310 - 117 * np.clip((y - 370) / 97, 0, 1)
legs = lower * np.clip((x - border) / 24, 0, 1)
hem = lower - legs

# First frame, count, columns, x, y, width, height, sheet Y, alpha.
# Keep tiles on a multiple of three. The final sheet is sampled at 2/3
# scale, still above both of the temple's camera resolutions.
tracks = [
    (1, 144, 18, 246, 0, 330, 414, 0, gaze),
    (145, 12, 12, 375, 384, 180, 180, 3312, hand),
    (157, 57, 19, 36, 54, 312, 312, 3492, body),
    (214, 42, 18, 18, 300, 330, 324, 4428, hem),
]
stance = (157, 19, 15, 162, 300, 396, 324, 5400, legs)
sheet = np.zeros((6048, 5940, 4), dtype=np.uint8)


def pack(frame, number, track):
    start, _, cols, left, top, w, h, offset, weight = track
    alpha = np.rint(frame[:, :, 3] * weight)
    rect = np.s_[top : top + h, left : left + w]
    if alpha.sum() != alpha[rect].sum():
        raise ValueError(f"Pose {number} extends past its gate")
    i = number - start
    px, py = i % cols * w, offset + i // cols * h
    # The cloth extends below the camera and is trimmed by the desk.
    tile = sheet[py : py + alpha[rect].shape[0], px : px + w]
    tile[:] = frame[rect]
    tile[:, :, 3] = alpha[rect]


with subprocess.Popen(
    [
        "ffmpeg",
        "-loglevel",
        "error",
        "-i",
        str(source / "pose%04d.png"),
        "-frames:v",
        "255",
        "-pix_fmt",
        "rgba",
        "-f",
        "rawvideo",
        "-",
    ],
    stdout=subprocess.PIPE,
) as decoder:
    for track in tracks:
        start, count = track[:2]
        for number in range(start, start + count):
            raw = decoder.stdout.read(620 * 660 * 4)
            frame = np.frombuffer(raw, dtype=np.uint8).reshape((620, 660, 4))
            pack(frame, number, track)
            # Reuse the lower body from the first row of chest samples.
            if stance[0] <= number < stance[0] + stance[1]:
                pack(frame, number, stance)
    if decoder.wait():
        raise RuntimeError("Could not read the rendered figure")

subprocess.run(
    [
        "ffmpeg",
        "-loglevel",
        "error",
        "-y",
        "-f",
        "rawvideo",
        "-pixel_format",
        "rgba",
        "-video_size",
        "5940x6048",
        "-i",
        "-",
        "-frames:v",
        "1",
        "-vf",
        "scale=3960:4032:flags=lanczos",
        "-c:v",
        "libwebp",
        "-quality",
        "91",
        str(media / "orator.webp"),
    ],
    input=sheet.tobytes(),
    check=True,
)
