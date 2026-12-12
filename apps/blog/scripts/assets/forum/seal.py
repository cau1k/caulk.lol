"""A wax impression of each binding's emblem for the title page."""

import sys
from math import cos, sin, tau
from pathlib import Path

import bpy

here = Path(__file__).resolve().parent
sys.path[:0] = [str(here), str(here.parent / "oracle")]
sys.dont_write_bytecode = True
bpy.ops.wm.read_factory_settings(use_empty=True)
from gifts import make_gifts
from mesh import pigment
from studio import lathe, light, material, obj, optics, orb, scene, wire

out = Path(sys.argv[sys.argv.index("--") + 1])
music = "lyre" in sys.argv
name = "lyre" if music else "quill"
optics(384, 384, 40)
scene.render.film_transparent = True
scene.render.image_settings.color_mode = "RGBA"
camera = obj("Seal", bpy.data.cameras.new("Stamp"), (0, 0, 6))
camera.data.type = "ORTHO"
camera.data.ortho_scale = 2.63
scene.camera = camera
wax = material("Sealing wax", "781631" if music else "055956", 0.18, 0.36, tooth=85)
gold = material("Gold leaf", "ffbf58", 0.71, 0.28, 0.19, 76)
base = lathe(
    "Wax",
    (0, 0, 0),
    [
        (0, 1.08),
        (0.04, 1.2),
        (0.09, 1.21),
        (0.17, 1.173),
        (0.2, 1.06),
        (0.161, 1.018),
        (0.155, 0.88),
    ],
    wax,
    n=150,
)
for v in base.data.vertices:
    x, y, z = v.co
    amt = max(0, (x * x + y * y) ** 0.5 - 1)
    v.co.x += (0.26 * sin(4 * y) + 0.09 * sin(13 * y + x)) * amt
    v.co.y += (0.21 * cos(7 * x) + 0.1 * sin(11 * x)) * amt
for radius, r in [(0.94, 0.018), (0.83, 0.01)]:
    wire(
        "Rim",
        [
            (radius * sin(tau * i / 100), radius * cos(tau * i / 100), 0.163)
            for i in range(100)
        ],
        r,
        gold,
        base,
        True,
    )
for i in range(48):
    orb(
        "Bead",
        (0.89 * sin(i * tau / 48), 0.89 * cos(i * tau / 48), 0.166),
        (0.023,) * 3,
        gold,
        base,
        5,
    )
make_gifts(pigment("Enamel"), pigment("Foil"))
emblem = bpy.data.objects["Kithara" if music else "Quill"]
for child in bpy.data.objects["Quill" if music else "Kithara"].children_recursive:
    child.hide_render = True
emblem.location = (0, 0, 0.21)
emblem.scale = (1, 1, 0.45)
for child in emblem.children_recursive:
    if child.type == "MESH":
        child.data.materials[0] = gold
light("Sun", (-2, 3, 4), "ffe5ae", 470, 2.0, (0, 0, 0))
light("Window", (3, -0.25, 2), "ffe4ba", 208, 2.8, (0, 0, 0))
light("Sky", (0, -3, 1), "b2cfff", 105, 1.8, (0, 0, 0))
scene.render.filepath = str(out / f"{name}-seal.png")
bpy.ops.render.render(write_still=True)
