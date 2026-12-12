"""A broken crescent of stars shines through the parting vapour."""

import sys
from math import cos, pi, sin, tau
from pathlib import Path
from random import Random

import bpy

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))
bpy.ops.wm.read_factory_settings(use_empty=True)
from studio import bloom, key, material, obj, optics, scene, surface, wire

dest = Path(sys.argv[sys.argv.index("--") + 1])
dest.mkdir(exist_ok=True, parents=True)
optics(448, 192, 5)
scene.world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0
scene.frame_end = 40
bloom()
camera = obj("Star chart", bpy.data.cameras.new("Star chart"), (0, -6, 0))
scene.camera = camera
camera.rotation_euler = (pi / 2, 0, 0)
camera.data.type = "ORTHO"
camera.data.ortho_scale = 4.2
gold = material("Gilt", "ffb659", flame=5)
ice = material("Scintillation", "9ddfff", flame=9)
silk = material("Hairline", "ffcb76", flame=1.9)
spark = material("Light", "ffeeae", flame=17)
rand = Random(143)
crown = obj("Corona Borealis", None, (0, 0, 0))


def star(p, radius, mat, start, end):
    ray = []
    for i in range(8):
        a = tau * i / 8
        r = radius if i % 2 == 0 else radius * 0.27
        ray.append((0.86 * r * cos(a), 0, 1.48 * r * sin(a)))
    point = surface("Flare", ray, [tuple(range(8))], mat, crown, p)
    key(point, "scale", start, (0,) * 3)
    key(point, "scale", start + 3, (1.43,) * 3)
    key(point, "scale", start + 7, (0.75,) * 3)
    key(point, "scale", end - 3, (1.03,) * 3)
    key(point, "scale", end, (0,) * 3)
    key(point, "rotation_euler", start, (0, -0.49, 0))
    key(point, "rotation_euler", end, (0, 0.28, 0))
    return point


# The crown is seen obliquely and unfolds from the outside in.
arc = [
    (-1.31, 0, 0.34),
    (-1, 0, 0.07),
    (-0.72, 0, -0.214),
    (-0.19, 0, -0.32),
    (0.27, 0, -0.24),
    (0.78, 0, -0.115),
    (1.12, 0, 0.27),
]
for i, p in enumerate(arc):
    start = 2 + 2 * i
    star(p, 0.11 if i == 3 else 0.054, spark if i % 2 else gold, start, 31 + i)
    if i == 0:
        continue
    line = wire("Trace", [arc[i - 1], p], 0.004, silk, crown)
    key(line.data, "bevel_factor_end", start - 2, 0)
    key(line.data, "bevel_factor_end", start + 1, 1)
    key(line.data, "bevel_factor_start", start + 22, 0)
    key(line.data, "bevel_factor_start", start + 25, 1)

for i in range(49):
    x, z = rand.uniform(-1.64, 1.64), rand.uniform(-0.57, 0.39)
    start = rand.randint(1, 19)
    p = (x, 0.2, z)
    m = star(p, rand.uniform(0.007, 0.024), ice if i % 3 else gold, start, start + 18)
    key(m, "location", start, p)
    key(m, "location", start + 18, (x + 0.08, 0.25, z + rand.uniform(0.08, 0.37)))

key(crown, "rotation_euler", 1, (0, 0.1, -0.31))
key(crown, "rotation_euler", 40, (0.12, -0.09, 0.26))
key(crown, "location", 1, (0, 0, -0.11))
key(crown, "location", 40, (0, 0, 0.1))
scene.render.filepath = "//renders/stars"
scene.frame_set(16)
bpy.ops.wm.save_as_mainfile(filepath=str(dest / "stars.blend"), compress=True)
scene.render.filepath = str(dest / "stars")
bpy.ops.render.render(animation=True)
