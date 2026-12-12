"""Twenty poses for each cast bronze tablet. Run with the destination directory after --."""

import sys
from math import cos, pi, sin, tau
from pathlib import Path

import bpy

here = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path[:0] = [str(here), str(here.parent / "oracle")]
bpy.ops.wm.read_factory_settings(use_empty=True)

from gifts import make_gifts
from mesh import pigment
from studio import box, hoop, key, light, material, obj, optics, orb, scene, wire

dest = Path(sys.argv[sys.argv.index("--") + 1])
optics(324, 440, 24)
scene.render.film_transparent = True
scene.render.image_settings.color_mode = "RGBA"
scene.frame_end = 20
camera = obj("Tablet camera", bpy.data.cameras.new("Portrait"), (0, -5, 0))
scene.camera = camera
camera.rotation_euler = (pi / 2, 0, 0)
camera.data.type = "ORTHO"
camera.data.ortho_scale = 2.2
light("Gold", (-2, -3, 3), "ffe5b2", 330, 2.2, (0, 0, 0))
light("Blue rim", (1, 0.5, 1), "99dfff", 195, 1.5, (0, 0, 0))
light("Underlight", (-1, -2, -3), "ff872e", 82, 2, (0, 0, 0))
light("Softbox", (3, -2, 1), "dee7ff", 112, 1.7, (0, 0, 0))
gold = material("Gold", "f5ad4a", 0.76, 0.26, 0.19)
bright = material("Filigree", "ffdc92", 0.7, 0.21, 0.41)
bronze = material("Cast edge", "9d6534", 0.65, 0.31)
enamel = pigment("Enamel")
enamel.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.28
make_gifts(enamel, pigment("Inlay", True))


def tablet(name, side, face, tint):
    tablet = obj(name, None, (0, 0, 0))
    stone = material("Marble", face, 0.22, 0.56, tooth=78)
    gems = material("Stones", tint, 0.54, 0.23, 0.92)
    box("Bronze body", (0, 0, 0), (1.52, 0.14, 2.10), bronze, tablet, 0.06)
    box("Rim", (0, -0.054, 0), (1.506, 0.051, 2.083), gold, tablet, 0.023)
    box("Slab", (0, -0.078, 0), (1.466, 0.043, 2.04), stone, tablet, 0.02)
    for w in [0.68, 0.707]:
        h = w + 0.29
        cut = 0.09
        pts = [
            (w - cut, h),
            (-w + cut, h),
            (-w, h - cut),
            (-w, -h + cut),
            (-w + cut, -h),
            (w - cut, -h),
            (w, -h + cut),
            (w, h - cut),
        ]
        wire("Chamfer", [(x, -0.102, z) for x, z in pts], 0.006, bright, tablet, True)
    for i in [-1, 1]:
        for j in [-1, 1]:
            box(
                "Socket", (i * 0.644, -0.116, j * 0.928), (0.083, 0.03, 0.083), gold, tablet, 0.009
            ).rotation_euler.y = pi / 4
            orb("Stud", (i * 0.644, -0.145, j * 0.928), (0.027, 0.018, 0.027), gems, tablet)
        for z in [0.822, -0.79]:
            wire("Rule", [(i * 0.126, -0.104, z), (i * 0.464, -0.104, z)], 0.006, gold, tablet)
            box(
                "Point", (i * 0.475, -0.11, z), (0.041, 0.023, 0.041), bright, tablet
            ).rotation_euler.y = pi / 4
    medal = obj("Seal", None, (0, -0.115, 0.212), tablet)
    for r, w in [(0.444, 0.012), (0.511, 0.006), (0.552, 0.008)]:
        hoop("Orbit", r, w, gold, medal)
    for i in range(48):
        a = tau * i / 48
        ob = box(
            "Ray",
            (0.484 * sin(a), 0, 0.484 * cos(a)),
            (0.013, 0.025, 0.083 if i % 4 == 0 else 0.038),
            bright,
            medal,
        )
        ob.rotation_euler.y = a
    hoop("Reverse", 0.48, 0.018, gold, tablet, 0.077)
    for i in range(8):
        a = tau * i / 8
        box(
            "Sun", (0.25 * sin(a), 0.08, 0.25 * cos(a)), (0.061, 0.028, 0.62), gold, tablet, 0.012
        ).rotation_euler.y = a
    # Oracle vertices use +Y up. Put that axis along the length of the tablet.
    gift = bpy.data.objects[name]
    gift.parent = tablet
    gift.location = (0, -0.305, 0.205)
    gift.rotation_euler = (pi / 2, 0, 0)
    gift.scale = (0.705,) * 3
    light("Halo", (0, -0.214, 0.22), tint, 1.9, 0.23, parent=tablet)
    for frame, turn, size, z in [
        (1, 3.08, 0.18, -0.46),
        (5, 2.57, 0.59, -0.22),
        (10, 0.98, 0.91, 0.02),
        (15, -0.14, 1.015, 0),
        (20, 0, 1, 0),
    ]:
        key(tablet, "rotation_euler", frame, (turn * 0.07, side * turn * 0.16, side * turn))
        key(tablet, "scale", frame, (size,) * 3)
        key(tablet, "location", frame, (0, 0, z))
        key(gift, "rotation_euler", frame, (pi / 2, side * turn * 0.71, 0))
    return tablet


panels = [tablet("Quill", -1, "042436", "34fff5"), tablet("Kithara", 1, "210d38", "ce73ff")]
for i, filename in enumerate(["write-simply", "walzer"]):
    for j, panel in enumerate(panels):
        for ob in panel.children_recursive:
            ob.hide_render = i != j
    scene.render.filepath = str(dest / filename)
    scene.frame_set(20)
    if "render" in sys.argv:
        bpy.ops.render.render(animation=True)
    else:
        scene.render.filepath += ".png"
        bpy.ops.render.render(write_still=True)
