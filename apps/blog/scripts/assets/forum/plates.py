"""Pack the articulated figure onto a single mobile-sized texture."""

import subprocess
import sys
from pathlib import Path

import numpy as np

source, media = map(Path, sys.argv[sys.argv.index("--") + 1 :])

# In the 660 × 620 projection the wrist moves with the head. The left hand,
# the upper chest and the fabric have separate clocks. Feather the boundaries
# over stationary parts of the scan so premultiplied colors sum to one.
y, x = np.mgrid[:620, :660]
gaze = np.clip((x - 311) / 24, 0, 1) * np.clip((409 - y) / 28, 0, 1)
body = (1 - gaze) * np.clip((348 - y) / 36, 0, 1)
hand = (
    np.clip((x - 389) / 30, 0, 1) * np.clip((y - 412) / 18, 0, 1) * np.clip((561 - y) / 22, 0, 1)
)
hem = 1 - gaze - body - hand

# First frame, count, columns, x, y, width, height, sheet Y, alpha.
# Keep tiles on a multiple of three. The final sheet is sampled at 2/3
# scale, still above both of the temple's camera resolutions.
tracks = [
    (1, 144, 18, 300, 0, 276, 414, 0, gaze),
    (145, 12, 12, 375, 384, 180, 180, 3312, hand),
    (157, 18, 18, 48, 54, 306, 300, 3492, body),
    (175, 42, 9, 18, 300, 540, 324, 3792, hem),
]
sheet = np.zeros((5412, 5508, 4), dtype=np.uint8)
with subprocess.Popen(
    [
        "ffmpeg",
        "-loglevel",
        "error",
        "-i",
        str(source / "pose%04d.png"),
        "-frames:v",
        "216",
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
        "5508x5412",
        "-i",
        "-",
        "-frames:v",
        "1",
        "-vf",
        "scale=3672:3608:flags=lanczos",
        "-c:v",
        "libwebp",
        "-quality",
        "91",
        str(media / "orator.webp"),
    ],
    input=sheet.tobytes(),
    check=True,
)
