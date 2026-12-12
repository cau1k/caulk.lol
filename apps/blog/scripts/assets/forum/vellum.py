"""Bound leaves. Form the arc from unit tangent vectors, so paper cannot stretch."""

from itertools import pairwise
from math import cos, pi, sin
from random import Random

from studio import connect, surface


def ease(t):
    t = min(1, max(0, t))
    return t * t * (3 - 2 * t)


def page(parent, name, mat, ink, ruby, gold, score=False):
    n, m = 34, 10
    vertices = [(i / n, (j / m - 0.5) * 1.736, 0.0) for j in range(m + 1) for i in range(n + 1)]
    faces = connect(n + 1, m + 1, False)
    paints = [0] * len(faces)

    def line(a, b, thick, color, back=False):
        index = len(vertices)
        u, v = a
        x, y = b
        if back:
            x, u = 1 - x, 1 - u
        length = ((x - u) ** 2 + (y - v) ** 2) ** 0.5
        dx = thick * (v - y) / length
        dy = thick * (x - u) / length
        z = -0.0016 if back else 0.0016
        vertices.extend(
            [(u - dx, v - dy, z), (x - dx, y - dy, z), (x + dx, y + dy, z), (u + dx, v + dy, z)]
        )
        faces.append(tuple(range(index, index + 4)))
        paints.append(color)

    def rule(l, r, y, w, p, back):
        for i in range(12):
            line((l + (r - l) * i / 12, y), (l + (r - l) * (i + 1) / 12, y), w, p, back)

    # The recto carries the text or score, both faces carry illuminated margins.
    rng = Random(620)
    for back in (False, True):
        for y in (-0.737, 0.737):
            rule(0.08, 0.92, y, 0.007, 2, back)
            rule(0.08, 0.92, y * 0.961, 0.004, 3, back)
        for x in (0.085, 0.915):
            line((x, -0.75), (x, 0.75), 0.004, 2, back)
        if score:
            for j in range(5):
                y = 0.54 - j * 0.26
                for k in range(5):
                    rule(0.124, 0.863, y - k * 0.032, 0.004, 1, back)
                for i in range(10):
                    x = 0.16 + i * 0.072
                    z = y - 0.016 * rng.randint(1, 8)
                    line((x, z), (x + 0.017, z + 0.006), 0.017, 1, back)
                    line((x + 0.02, z), (x + 0.02, z + 0.095), 0.004, 1, back)
        else:
            for i in range(22):
                y = 0.63 - i * 0.059
                if i in (8, 16):
                    continue
                start = 0.425 if i < 5 else 0.14
                for j in range(5):
                    x = start + j * (0.84 - start) / 5
                    line(
                        (x, y),
                        (x + (0.84 - start) * rng.uniform(0.13, 0.19), y),
                        0.008,
                        1 if i else 2,
                        back,
                    )
            # Illuminated W in a gold cartouche.
            for y in (0.682, 0.338):
                line((0.125, y), (0.374, y), 0.008, 3, back)
            for x in (0.125, 0.374):
                line((x, 0.338), (x, 0.682), 0.007, 3, back)
            mark = [(0.153, 0.62), (0.193, 0.407), (0.25, 0.578), (0.307, 0.407), (0.347, 0.62)]
            for a, b in pairwise(mark):
                line(a, b, 0.016, 2, back)
    leaf = surface(name, vertices, faces, mat, parent, smooth=True)
    for pigment in (ink, ruby, gold):
        leaf.data.materials.append(pigment)
    leaf.data.polygons.foreach_set("material_index", paints)
    return leaf, vertices


def turn(leaf, points, start, number, frames):
    # Build the cross-section once for each height. A slight corner lead
    # breaks symmetry as the page catches the air and settles at the spine.
    leaf.shape_key_add(name="Paper")
    for pose in range(13):
        t = pose / 12
        key = leaf.shape_key_add(name="Curl", from_mix=False)
        profiles = {}
        for v, (u, y, z) in zip(key.data, points):
            if y not in profiles:
                phase = t + 0.06 * sin(pi * t) * y
                angle = pi * phase
                arch = 0.15 * cos(angle) + 0.65 * sin(angle)
                x = 0
                h = 0.201 - 0.006 * number + 0.013 * number * phase
                profile = []
                for j in range(35):
                    a = angle + arch * (1 - 2 * j / 34) - 0.012 * cos(angle)
                    profile.append((x, h, a))
                    x += 1.288 * cos(a) / 34
                    h += 1.288 * sin(a) / 34
                profiles[y] = profile
            pos = min(33, int(34 * u))
            x, h, a = profiles[y][pos]
            r = 34 * u - pos
            x += (profiles[y][pos + 1][0] - x) * r
            h += (profiles[y][pos + 1][1] - h) * r
            v.co = (x - z * sin(a), y, h + z * cos(a))
        # Interpolate adjacent shapes as a partition of unity, including
        # frames where a leaf is resting flat on either side.
        for frame in range(1, frames + 1):
            p = ease((frame - start) / 13)
            key.value = max(0, 1 - abs(12 * p - pose))
            key.keyframe_insert(data_path="value", frame=frame)
