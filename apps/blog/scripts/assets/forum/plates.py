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
hem = 1 - gaze - body - hand

# First frame, count, columns, x, y, width, height, sheet Y, alpha.
# Keep tiles on a multiple of three. The final sheet is sampled at 2/3
# scale, still above both of the temple's camera resolutions.
tracks = [
    (1, 144, 18, 246, 0, 330, 414, 0, gaze),
    (145, 12, 12, 375, 384, 180, 180, 3312, hand),
    (157, 57, 19, 36, 54, 312, 312, 3492, body),
    (214, 42, 9, 18, 300, 540, 324, 4428, hem),
]
sheet = np.zeros((6048, 5940, 4), dtype=np.uint8)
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
    for start, count, cols, left, top, w, h, offset, weight in tracks:
        for i in range(count):
            raw = decoder.stdout.read(620 * 660 * 4)
            frame = np.frombuffer(raw, dtype=np.uint8).reshape((620, 660, 4))
            alpha = np.rint(frame[:, :, 3] * weight)
            rect = np.s_[top : top + h, left : left + w]
            if alpha.sum() != alpha[rect].sum():
                raise ValueError(f"Pose {start + i} extends past its gate")
            px, py = i % cols * w, offset + i // cols * h
            # The cloth extends below the camera and is trimmed by the desk.
            tile = sheet[py : py + alpha[rect].shape[0], px : px + w]
            tile[:] = frame[rect]
            tile[:, :, 3] = alpha[rect]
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
