"""blender -b -P apps/blog/scripts/assets/oracle/build.py (from any directory)."""

import math
import random
import sys
from pathlib import Path

import bpy

here = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(here))
from mesh import Part, pivot, pigment, TAU
from idol import make_idol
from gifts import make_gifts
from poses import performance

rng = random.Random(509)
bpy.ops.wm.read_factory_settings(use_empty=True)
metal = pigment("Hammered pigment")
glow = pigment("Oracle fire", True)
make_idol(metal, glow)
performance()

temple = pivot("Capitolium")
m = Part(temple)
stone = "4a486c"
# A processional path, broken fluted colonnades and a ring of gilded floor inlays.
for step in range(4):
    m.box(
        (0, -0.88 + step * 0.16, -1.3),
        (11 - step * 0.52, 0.17, 7.5 - step * 0.58),
        ["27283e", "38384e", "444159", "4c4558"][step],
    )
for x in (-1, 1):
    for i in range(4):
        px = x * (4.65 + 0.85 * i)
        pz = 1.6 - i * 3.4
        h = [5.5, 3.6, 5.4, 4.3][i]
        for y, size, depth in [
            (-0.4, 1.04, 0.42),
            (-0.13, 0.92, 0.20),
            (0.03, 0.77, 0.13),
        ]:
            m.box((px, y, pz), (size, depth, size), stone)
        m.lathe(
            (px, 0.10, pz),
            [
                (0, 0.40, 0.40),
                (0.14, 0.44, 0.44),
                (0.21, 0.34, 0.34),
                (h - 0.18, 0.295, 0.295),
                (h, 0.37, 0.37),
            ],
            stone,
            12,
        )
        for j in range(8):
            angle = TAU * j / 8
            base = (px + 0.333 * math.sin(angle), 0.35, pz + 0.333 * math.cos(angle))
            top = (px + 0.285 * math.sin(angle), h - 0.16, pz + 0.285 * math.cos(angle))
            m.rod(base, top, 0.046, 0.036, "585270", 4)
        m.box((px, h + 0.14, pz), (0.89, 0.17, 0.91), stone)
        m.box((px, h + 0.24, pz), (0.99, 0.07, 1.0), "886d62")
    for i in range(3):
        for h in range(3 + i):
            m.box(
                (x * (5.9 + i * 1.4) + 0.15 * (h % 2), -0.6 + h * 0.42, -4.8 - i),
                (1.30, 0.40, 0.8),
                stone,
            )
    # Geometric fire bowls sit inside the two near columns.
    px = x * 3.48
    m.lathe(
        (px, -0.42, 0.65),
        [
            (0, 0.6, 0.6),
            (0.14, 0.52, 0.52),
            (0.24, 0.26, 0.26),
            (0.80, 0.20, 0.20),
            (1.05, 0.50, 0.50),
            (1.17, 0.56, 0.56),
        ],
        "73543d",
        8,
    )
    fire = pivot("Brazier" + ("West" if x < 0 else "East"), temple, (px, 0.68, 0.65))
    f = Part(fire)
    for j in range(6):
        cx = rng.uniform(-0.20, 0.20)
        z = rng.uniform(-0.16, 0.16)
        length = rng.uniform(0.24, 0.57)
        f.rod(
            (cx, 0, z),
            (cx + 0.09, length, z - 0.06),
            0.13,
            0.008,
            ["fc9a47", "f3cf65", "ee7741"][j % 3],
            4,
        )
    f.finish(glow, "flame")
for ring in (2.15, 2.23, 2.7):
    for i in range(64):
        a, b = TAU * i / 64, TAU * (i + 1) / 64
        m.rod(
            (ring * math.cos(a), -0.28, ring * math.sin(a) - 0.65),
            (ring * math.cos(b), -0.28, ring * math.sin(b) - 0.65),
            0.012,
            0.012,
            "c59657",
            4,
        )
m.finish(metal)
# The orrery rotates behind the crown: solid rings, compass teeth and floating diamonds.
for name, r, teeth in [("Aureole", 1.19, 32), ("OuterDial", 1.38, 16)]:
    dial = pivot(name, None, (0, 3.12, -0.73))
    d = Part(dial)
    for i in range(96):
        a, b = TAU * i / 96, TAU * (i + 1) / 96
        d.rod(
            (r * math.cos(a), r * math.sin(a), 0),
            (r * math.cos(b), r * math.sin(b), 0),
            0.012,
            0.012,
            "d9aa5f",
            4,
        )
    for i in range(teeth):
        a = TAU * i / teeth
        size = 0.10 if i % 4 else 0.22
        d.rod(
            ((r - 0.045) * math.cos(a), (r - 0.045) * math.sin(a), 0),
            ((r + size) * math.cos(a), (r + size) * math.sin(a), 0),
            0.018,
            0.007,
            "f1cb78",
            4,
        )
        if i % 4 == 0:
            d.gem(
                ((r + size + 0.055) * math.cos(a), (r + size + 0.055) * math.sin(a), 0),
                (0.04, 0.06, 0.027),
                "ffe084",
                4,
            )
    d.finish(glow)
make_gifts(pigment("Relic enamel"), glow)
out = here.parents[2] / "public/media/skills/oracle.glb"
bpy.ops.export_scene.gltf(
    filepath=str(out),
    export_format="GLB",
    export_yup=False,
    export_cameras=False,
    export_lights=False,
    export_animations=True,
    export_animation_mode="NLA_TRACKS",
    export_anim_slide_to_zero=True,
    export_vertex_color="ACTIVE",
)
