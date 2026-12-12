"""Two illuminated codices, rendered from the same reading angle. See render.sh."""

import sys
from math import cos, pi, sin, tau
from pathlib import Path

import bpy

here = Path(__file__).resolve().parent
sys.path[:0] = [str(here), str(here.parent / "oracle")]
sys.dont_write_bytecode = True
bpy.ops.wm.read_factory_settings(use_empty=True)
from gifts import make_gifts
from mesh import pigment
from studio import box, key, light, material, obj, optics, orb, scene, wire
from vellum import ease, page, turn

dest = Path(sys.argv[sys.argv.index("--") + 1])
music = "lyre" in sys.argv
name = "lyre" if music else "quill"
frames = 36
optics(540, 486, 20)
scene.render.film_transparent = True
scene.render.image_settings.color_mode = "RGBA"
scene.frame_end = frames
camera = obj("Reading angle", bpy.data.cameras.new("Vellum"), (0, -5.8, 6.38))
scene.camera = camera
camera.rotation_euler = (-camera.location).to_track_quat("-Z", "Y").to_euler()
camera.data.type = "ORTHO"
camera.data.ortho_scale = 3.22
camera.data.shift_y = 0.163

gold = material("Gold leaf", "efaf51", 0.74, 0.28, 0.20)
foil = material("Gilt", "ffe39a", 0.60, 0.23, 0.32)
hide = material("Goatskin", "711839" if music else "075052", 0.22, 0.44, tooth=95)
dark = material("Spine", "310e27" if music else "0a252a", 0.17, 0.51, tooth=90)
gem = material("Enamel", "ff7c77" if music else "42fff5", 0.4, 0.22, 0.61)
paper = material("Vellum", "f0d7ad", 0, 0.82, tooth=60)
ink = material("Ink", "211124", 0, 0.91)
carmine = material("Vermilion", "8f261b")
edge = material("Gilded fore edge", "d49a54", 0.47, 0.39, tooth=65)
root = obj("Binding", None, (0, 0, 0))
cover = obj("Front board", None, (0, 0, 0.278), root)
box("Back board", (0.68, 0, 0.036), (1.404, 1.85, 0.064), dark, root, 0.02)
box("Block", (0.646, 0, 0.112), (1.29, 1.742, 0.114), edge, root, 0.012)
for i in range(11):
    box(
        "Signatures",
        (0.648, 0, 0.068 + 0.009 * i),
        (1.301 + 0.003 * sin(i), 1.749 + 0.005 * cos(i), 0.0055),
        paper if i % 3 else gold,
        root,
        0.002,
    )
box("Endpaper", (0.652, 0, 0.164), (1.297, 1.752, 0.014), paper, root, 0.005)
box("Spine", (-0.028, 0, 0.147), (0.116, 1.852, 0.287), dark, root, 0.047)
for y in [-0.79, -0.62, 0.62, 0.79, -0.22, 0.22]:
    box("Raised band", (-0.037, y, 0.149), (0.125, 0.043, 0.304), gold, root, 0.02)
box("Leather", (0.676, 0, 0), (1.406, 1.857, 0.079), hide, cover, 0.025)
box("Lining", (0.669, 0, -0.042), (1.308, 1.764, 0.009), paper, cover, 0.004)
box("Hinge", (0.023, 0, 0.016), (0.109, 1.84, 0.061), dark, cover, 0.027)


def border(w, h, r, mat):
    wire(
        "Rule",
        [
            (0.695 + x, y, 0.044)
            for x, y in (
                (w - r, h),
                (-w + r, h),
                (-w, h - r),
                (-w, -h + r),
                (-w + r, -h),
                (w - r, -h),
                (w, -h + r),
                (w, h - r),
            )
        ],
        0.009,
        mat,
        cover,
        True,
    )


border(0.589, 0.854, 0.043, foil)
border(0.548, 0.802, 0.144, gold)
for i in [-1, 1]:
    for j in [-1, 1]:
        x, y = 0.695 + i * 0.541, j * 0.799
        box("Corner", (x, y, 0.068), (0.113, 0.113, 0.028), gold, cover, 0.01).rotation_euler.z = (
            pi / 4
        )
        orb("Cabochon", (x, y, 0.093), (0.032, 0.032, 0.021), gem, cover)
        for k in range(5):
            a = pi / 2 * k / 4
            ob = orb(
                "Acanthus",
                (x - i * 0.267 * cos(a), y - j * 0.27 * sin(a), 0.055),
                (0.077, 0.023, 0.01),
                gold,
                cover,
            )
            ob.rotation_euler.z = a * i * j
    wire("Line", [(0.54, i * 0.668, 0.05), (0.854, i * 0.668, 0.05)], 0.007, foil, cover)
    box(
        "Mark", (0.697, i * 0.668, 0.052), (0.063, 0.063, 0.017), gold, cover, 0.005
    ).rotation_euler.z = pi / 4
for r, w in [(0.515, 0.012), (0.464, 0.005)]:
    wire(
        "Medallion",
        [(0.696 + r * sin(k * tau / 96), r * cos(k * tau / 96), 0.048) for k in range(96)],
        w,
        gold,
        cover,
        True,
    )
for k in range(48):
    a = k * tau / 48
    box(
        "Sunburst",
        (0.696 + 0.487 * sin(a), 0.487 * cos(a), 0.055),
        (0.012, 0.079 if k % 4 == 0 else 0.024, 0.012),
        foil,
        cover,
    ).rotation_euler.z = -a
make_gifts(pigment("Votive enamel"), pigment("Gilt", True))
relic = bpy.data.objects["Kithara" if music else "Quill"]
other = bpy.data.objects["Quill" if music else "Kithara"]
for child in other.children_recursive:
    child.hide_render = True
relic.parent = cover
relic.location = (0.69, 0, 0.096)
relic.scale = (0.78, 0.78, 0.325)
for part in relic.children_recursive:
    if part.type == "MESH" and not music:
        part.data.materials[0] = foil
for i in range(5):
    leaf, points = page(root, "Folio", paper, ink, carmine, gold, music)
    turn(leaf, points, [5, 9, 13, 18, 100][i], i, frames)

for f in range(1, frames + 1):
    swing = ease((f - 1) / 18)
    unfold = ease((f - 2) / 20)
    angle = swing * pi * 0.998 + 0.041 * sin(0.56 * (f - 19)) * ease((f - 18) / 2) * (
        1 - ease((f - 19) / 12)
    )
    size = 1 - 0.065 * unfold
    key(root, "location", f, (-0.657 * (1 - unfold), 0, 0.018 * sin(swing * pi)))
    key(root, "scale", f, (size,) * 3)
    key(root, "rotation_euler", f, (0, 0, (1 if music else -1) * (0.09 - 0.063 * unfold)))
    key(cover, "rotation_euler", f, (0, -angle, 0))
    key(cover, "location", f, (0, 0, 0.274 - 0.205 * ease((f - 10) / 9)))

light("Softbox", (-2, -2, 4), "ffdfa4", 248, 3.2, (0, 0, 0))
light("Candle", (2, -1, 1.1), "ff9d48", 87, 1.3, (0, 0, 0))
light("Night", (0.26, 3, 2.1), "8ad7ff", 218, 2.6, (0, 0, 0))
scene.frame_set(1)
if "render" in sys.argv:
    scene.render.filepath = "//renders/" + name
    bpy.ops.wm.save_as_mainfile(filepath=str(dest / (name + ".blend")), compress=True)
    scene.render.filepath = str(dest / name)
    bpy.ops.render.render(animation=True)
else:
    for f in [1, 10, 17, 24, 36]:
        scene.frame_set(f)
        scene.render.filepath = str(dest / (name + str(f) + ".png"))
        bpy.ops.render.render(write_still=True)
