"""Pack three Blender actions into one WebP, keeping both sides below 4096."""

import subprocess
import sys
from pathlib import Path

import numpy as np

source, media = map(Path, sys.argv[sys.argv.index("--") + 1 :])


def encode(pixels, filename):
    h, w, _ = pixels.shape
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
            f"{w}x{h}",
            "-i",
            "-",
            "-frames:v",
            "1",
            "-c:v",
            "libwebp",
            "-quality",
            "89",
            str(media / filename),
        ],
        input=pixels.tobytes(),
        check=True,
    )


# Window coordinates in a 660 × 620 projection. Feather the boundaries
# at the back of the neck and across the pinned cloth above the elbow.
y, x = np.mgrid[:620, :660]
neck = 322 + 19 * np.clip((y - 136) / 70, 0, 1)
gaze = np.clip((x - neck) / 28, 0, 1) * np.clip((292 - y) / 32, 0, 1)
hem = np.clip((y - 314) / 38, 0, 1)
# First frame, count, columns, x, y, width, height, atlas Y, alpha.
# The adjoining layers share the same rays and sum to one. The browser
# adds their premultiplied colors, including between two adjacent poses.
tracks = [
    (1, 60, 15, 320, 20, 256, 272, 0, gaze),
    (61, 18, 7, 50, 20, 544, 336, 1088, 1 - gaze - hem),
    (79, 42, 7, 20, 300, 544, 320, 2096, hem),
]

sheet = np.zeros((4016, 3840, 4), dtype=np.uint8)
with subprocess.Popen(
    [
        "ffmpeg",
        "-loglevel",
        "error",
        "-i",
        str(source / "pose%04d.png"),
        "-frames:v",
        "120",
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
            tile = sheet[py : py + h, px : px + w]
            tile[:] = frame[rect]
            tile[:, :, 3] = alpha[rect]
    if decoder.wait():
        raise RuntimeError("Could not read the rendered figure")
encode(sheet, "thinker.webp")

# A fixed screen of warm staggered phosphor dots and two grain sizes.
# The texture is independent of the movie's resolution and compression.
rng = np.random.default_rng(90)
v, u = np.mgrid[:192, :192]
fine = rng.normal(size=v.shape)
soft = rng.normal(size=(96, 96))[v // 2, u // 2]
dots = ((v % 2 == 0) & ((u + v) % 4 == 0)).astype(float)
power = 0.024 * fine + 0.018 * soft + 0.095 * dots - 0.012
screen = np.empty((192, 192, 4), dtype=np.uint8)
screen[:, :, :3] = np.where(power[:, :, None] > 0, (235, 202, 151), (7, 4, 12))
screen[:, :, 3] = np.rint(np.abs(power) * 255)
encode(screen, "screen.webp")
