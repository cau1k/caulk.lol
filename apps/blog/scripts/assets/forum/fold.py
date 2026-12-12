"""Animate the reading copy and bake its projected paper mesh for live ink."""

import json
from math import pi, sin

import bpy
from studio import connect, key, obj, scene, surface
from vellum import ease

# Page geometry is independent of the text. Each reading layout can print
# the current columns on either side of the same physical sheet.
cols, rows = 12, 4


def curl(u, v, phase):
    from math import cos

    angle = pi * phase
    bend = 0.18 * cos(angle) + 0.96 * sin(angle)
    x, z = 0, 0
    for i in range(round(u * 48)):
        theta = angle + bend * (1 - (2 * i + 1) / 48)
        x += cos(theta) / 48
        z += sin(theta) / 48
    return (x * 1.403, (0.5 - v) * 1.8, 0.196 + z * 1.39)


def animate(volume, paper, dest):
    scene.frame_end = 24
    # In the browser the desk position and travel depend on the selected
    # binding. Bake in a unit space, then map travel to the actual endpoints.
    for f, travel, pitch, bank in [
        (1, 0, 0.728, -0.025),
        (5, 0.161, 0.655, -0.055),
        (12, 0.765, 0.227, 0.021),
        (17, 0.978, 0.027, -0.009),
        (20, 1.007, -0.009, 0.002),
        (24, 1, 0, 0),
    ]:
        key(volume, "location", f, (0, 0, travel - 1))
        key(volume, "rotation_euler", f, (pitch, 0, bank))
    # The type rises out of the paper one glyph at a time. Store the sampled
    # action on an empty so the timing stays editable in the .blend.
    pen = obj("Ink • glyph", None, (0, 0, 0), volume)
    for f, x, y, spin, size in [
        (1, -0.13, 0.48, -0.55, 0.35),
        (7, 0.04, -0.11, 0.24, 1.18),
        (12, -0.02, 0.06, -0.13, 0.96),
        (18, 0.008, -0.018, 0.03, 1.02),
        (24, 0, 0, 0, 1),
    ]:
        key(pen, "location", f, (x, y, 0))
        key(pen, "rotation_euler", f, (0, 0, spin))
        key(pen, "scale", f, (size,) * 3)
    uv = [(i / cols, j / rows) for j in range(rows + 1) for i in range(cols + 1)]
    faces = [tuple(reversed(face)) for face in connect(cols + 1, rows + 1, False)]
    leaf = surface(
        "Turning leaf",
        [curl(u, v, 0) for u, v in uv],
        faces,
        paper,
        volume,
        smooth=True,
    )
    leaf.shape_key_add(name="Recto")
    for stage in range(1, 17):
        shape = leaf.shape_key_add(name="Page", from_mix=False)
        t = stage / 16
        for pt, (u, v) in zip(shape.data, uv):
            pt.co = curl(u, v, t + 0.095 * sin(t * pi) * (v - 0.5))
        for f in range(1, scene.frame_end + 1):
            shape.value = max(0, 1 - abs(16 * ease((f - 1) / 23) - stage))
            shape.keyframe_insert(data_path="value", frame=f)

    motion = {"cols": cols, "rows": rows, "lift": [], "ink": [], "paper": []}
    for f in range(1, scene.frame_end + 1):
        scene.frame_set(f)
        motion["lift"].append(
            [
                round(v, 4)
                for v in (
                    volume.location.z + 1,
                    volume.rotation_euler.x,
                    volume.rotation_euler.z,
                )
            ]
        )
        motion["ink"].append(
            [
                round(v, 4)
                for v in (
                    pen.location.x,
                    pen.location.y,
                    pen.rotation_euler.z,
                    pen.scale.x,
                )
            ]
        )
        points = []
        evaluated = leaf.evaluated_get(bpy.context.evaluated_depsgraph_get())
        for vertex in evaluated.data.vertices:
            x, y, z = vertex.co
            # Weak perspective expands the outer corner as it approaches the
            # lens. Position units are thousandths of a page, relative to the fold.
            zoom = 1 / (1 - (z - 0.196) / 6.2)
            points.extend(
                [round(1000 * x * zoom / 1.395), round(1000 * (0.5 - y * zoom / 1.8))]
            )
        motion["paper"].append(points)
    dest.write_text(json.dumps(motion, separators=(",", ":")) + "\n")
    scene.frame_set(1)
