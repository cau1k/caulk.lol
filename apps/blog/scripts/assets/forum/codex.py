"""Full-size reading copy. Render the open binding and export a paper turn."""

import sys
from math import cos, exp, pi, sin, tau
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
bpy.ops.wm.read_factory_settings(use_empty=True)
from fold import animate
from studio import (
    box,
    connect,
    light,
    linear,
    material,
    obj,
    optics,
    orb,
    scene,
    surface,
    wire,
)

out = Path(sys.argv[sys.argv.index("--") + 1])
music = "lyre" in sys.argv
binding = "lyre" if music else "quill"
optics(1800, 1200, 24)
scene.render.film_transparent = True
scene.render.image_settings.color_mode = "RGBA"
camera = obj("Reader", bpy.data.cameras.new("Reader"), (0, 0, 7))
camera.data.type = "ORTHO"
camera.data.ortho_scale = 3.08
scene.camera = camera
cover = obj("Open volume", None, (0, 0, 0))
skin = material("Leather", "65122b" if music else "084048", 0.17, 0.4, tooth=100)
board = material("Spine", "261212", 0.16, 0.46, tooth=48)
foil = material("Gilded edge", "df9a38", 0.64, 0.4, 0.18, 50)
brass = material("Corner guards", "f2ba56", 0.69, 0.28, 0.16, 78)
brown = material("Oak gall", "874827", 0.12, 0.72)
ruby = material("Silk", "78162b" if not music else "14555a", 0.15, 0.5, tooth=75)
paper = material("Cotton", "f4dba8", 0.0, 0.9, tooth=185)
edge = material("Gatherings", "d1a467", 0.06, 0.64, tooth=85)

# A broad stain patterned with smaller flecks, so the fibres stay visible
# at reading size without fighting the black type.
nodes, links = paper.node_tree.nodes, paper.node_tree.links
coord = nodes.new("ShaderNodeTexCoord")
broad = nodes.new("ShaderNodeTexNoise")
broad.inputs["Scale"].default_value = 5.0
broad.inputs["Detail"].default_value = 8
links.new(coord.outputs["Object"], broad.inputs["Vector"])
grain = nodes.new("ShaderNodeTexNoise")
grain.inputs["Scale"].default_value = 155
links.new(coord.outputs["Object"], grain.inputs["Vector"])
mix = nodes.new("ShaderNodeMixRGB")
mix.inputs["Fac"].default_value = 0.39
links.new(broad.outputs["Fac"], mix.inputs[1])
links.new(grain.outputs["Fac"], mix.inputs[2])
ramp = nodes.new("ShaderNodeValToRGB")
for el, pos, color in zip(ramp.color_ramp.elements, (0.26, 0.64), ("d5ac74", "fff7de")):
    el.position = pos
    el.color = (*linear(color), 1)
links.new(mix.outputs[0], ramp.inputs[0])
links.new(ramp.outputs[0], nodes["Principled BSDF"].inputs["Base Color"])


def rise(u):
    # Curved signatures are sunk into the gutter and dip at the outer edge.
    return 0.033 + 0.178 * (1 - exp(-22 * u)) - 0.095 * u + 0.009 * sin(7 * u)


def xyz(u, v, side, layer=0, relief=0):
    x = (1.395 + 0.00165 * layer) * u
    y = v * (0.902 + 0.037 * sin(u * pi) - 0.024 * u + 0.00055 * layer)
    return (side * x, y + 0.014, rise(u) - 0.0067 * layer + relief)


def stroke(coords, w, pigment, side, elevated=0.002):
    wire(
        "Tooling",
        [xyz(u, v, side, relief=elevated) for u, v in coords],
        w,
        pigment,
        cover,
    )


def corners(s, j):
    # A leaf and seed head in each margin, reflected about the centre fold.
    for k in range(4):
        theta = 0.25 + k * 0.36
        path = []
        for a in range(29):
            t = a / 28
            r = (0.053 if k in (0, 3) else 0.038) * (1 - cos(t * tau))
            b = theta + sin(t * tau) * 0.17
            path.append((0.953 - r * cos(b), j * (0.929 - r * sin(b) * 1.5)))
        stroke(path, 0.0019, brown, s)
    for k in range(3):
        r = 0.011 + k * 0.003
        path = [
            (0.956 + r * cos(i * pi / 2), j * (0.933 + r * 1.5 * sin(i * pi / 2)))
            for i in range(5)
        ]
        stroke(path, 0.002, foil, s, 0.004)


box("Binding", (0, 0, -0.062), (2.996, 1.972, 0.094), board, cover, 0.034)
box("Spine rounding", (0, 0, -0.086), (0.22, 1.996, 0.17), skin, cover, 0.045)
for side in [-1, 1]:
    box("Morocco", (0.745 * side, 0, -0.032), (1.49, 1.966, 0.082), skin, cover, 0.021)
    for j in [-1, 1]:
        wire(
            "Binding rule",
            [
                (0.063 * side, j * 0.963, 0.011),
                (1.468 * side, j * 0.963, 0.011),
                (1.468 * side, 0, 0.011),
            ],
            0.004,
            foil,
            cover,
        )
        box(
            "Guard",
            (1.44 * side, 0.923 * j, 0.007),
            (0.106, 0.119, 0.012),
            brass,
            cover,
            0.006,
        )
        orb(
            "Pin", (1.463 * side, 0.951 * j, 0.017), (0.011, 0.011, 0.006), board, cover
        )
        orb("Pin", (1.463 * side, 0.951 * j, 0.021), (0.008, 0.008, 0.005), foil, cover)
        corners(side, j)
    for layer in range(15, -1, -1):
        points = [xyz(i / 72, j, side, layer) for j in (-1, 1) for i in range(73)]
        faces = connect(73, 2, False)
        if side < 0:
            faces = [tuple(reversed(face)) for face in faces]
        pigment = paper if layer == 0 else [paper, edge, foil, edge][layer % 4]
        sheet = surface("Signature", points, faces, pigment, cover, smooth=True)
        solid = sheet.modifiers.new("Weight", "SOLIDIFY")
        solid.thickness = 0.0055
    for j in [-1, 1]:
        for y, mat, r in ((0.939, brown, 0.0016), (0.92, foil, 0.002)):
            stroke([(0.028 + i * 0.932 / 70, j * y) for i in range(71)], r, mat, side)
        for u, mat in ((0.956, brown), (0.945, foil)):
            stroke([(u, j * 0.937), (u, 0)], 0.0016, mat, side)
        for v in (0.902, 0.924):
            stroke(
                [
                    (0.05 + i * 0.004, j * (v - 0.006 * sin(i * 0.25)))
                    for i in range(24)
                ],
                0.001,
                foil,
                side,
            )

# Doubled ribbon tucked through the fore edge. The gold tip follows the fold.
for row in range(2):
    side = 1 if row == 0 else -1
    verts = []
    for j in range(16):
        t = j / 15
        for i in range(11):
            s = i / 10 - 0.5
            verts.append(
                (
                    side * (1.37 + 0.16 * t - 0.024 * abs(s) * t**12),
                    0.5 - row * 1.02 + s * 0.156 + 0.008 * t,
                    0.071 + 0.013 * sin(t * pi) - 0.017 * t + 0.004 * cos(s * tau),
                )
            )
    tag = surface("Silk tab", verts, connect(11, 16, False), ruby, cover, smooth=True)
    for i in (1, 9):
        wire(
            "Stitch",
            [(x, y, z + 0.001) for x, y, z in verts[i::11]],
            0.0015,
            brass,
            cover,
        )

light("North", (-1.9, 2.8, 4.1), "ffe9c8", 258, 3.45, (0, 0, 0))
light("Window", (2, -0.26, 3.1), "ffeccd", 148, 2.8, (0, 0, 0))
light("Fill", (-0.35, -2, 2), "c3d8ff", 65, 3, (0, 0, 0))
scene.render.filepath = str(out / f"{binding}-spread.png")
bpy.ops.render.render(write_still=True)

animate(cover, paper, out / "fold.json")
scene.render.filepath = "//renders/folio"
bpy.ops.wm.save_as_mainfile(
    filepath=str(out / f"{binding}-reader.blend"), compress=True
)
