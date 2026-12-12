"""Additive plates for the responsive parts of the scene. Black is zero light."""

import sys
from math import cos, pi, sin, tau
from pathlib import Path
from random import Random

import bpy

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))
bpy.ops.wm.read_factory_settings(use_empty=True)
from studio import bloom, box, hoop, key, linear, obj, optics, scene

dest = Path(sys.argv[sys.argv.index("--") + 1])
optics(320, 320, 5)
scene.world.color = (0, 0, 0)
scene.world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0
scene.frame_end = 24
camera = obj("Plate", bpy.data.cameras.new("Plate"), (0, -5, 0))
scene.camera = camera
camera.rotation_euler = (pi / 2, 0, 0)
camera.data.type = "ORTHO"
camera.data.ortho_scale = 2.2
bloom()
rand = Random(47)


def emission(color):
    m = bpy.data.materials.new(color)
    n = m.node_tree.nodes
    e = n.new("ShaderNodeEmission")
    e.inputs[0].default_value = (*linear(color), 1)
    e.inputs[1].default_value = 6
    m.node_tree.links.new(e.outputs[0], n["Material Output"].inputs[0])
    return m


gold = emission("ffb64f")
blue = emission("47cfff")
ivory = emission("fff3d0")
violet = emission("b46cff")


def mote(parent, mat, sz):
    ob = box("Spark", (0, 0, 0), (sz, 0.01, sz), mat, parent)
    ob.rotation_euler.y = pi / 4
    return ob


# A glint blossoms into the marks on the armillary, then scatters.
def chime(mat):
    root = obj("Resonance", None, (0, 0, 0))
    for side in [-1, 1]:
        dial = obj("Dial", None, (0, 0, 0), root)
        hoop("Circle", 0.64, 0.008, mat, dial)
        for i in range(12):
            a = i * tau / 12
            ob = box(
                "Ray",
                (0.698 * sin(a), 0, 0.698 * cos(a)),
                (0.019, 0.011, 0.134 if i % 3 == 0 else 0.056),
                mat if i % 3 else ivory,
                dial,
            )
            ob.rotation_euler.y = a
        for f, r, pitch in [
            (1, 0.055, 0.1),
            (6, 0.7, 0.38),
            (14, 1, 0.99),
            (22, 1.16, 1.44),
            (24, 1.16, 1.57),
        ]:
            key(dial, "rotation_euler", f, (pitch * side, pitch * side, 0.3 * side * pitch))
            key(dial, "scale", f, (r,) * 3 if f < 22 else (r, 0.001, r))
        key(dial, "hide_render", 1, False)
        key(dial, "hide_render", 16, True)
    for i in range(58):
        end = rand.randint(10, 24)
        ob = mote(root, ivory if i % 4 == 0 else mat, rand.uniform(0.015, 0.052))
        a = rand.uniform(0, tau)
        d = rand.uniform(0.37, 1.015)
        key(ob, "location", 1, (0, 0, 0))
        key(ob, "location", end, (d * sin(a), 0, d * cos(a)))
        key(ob, "scale", 1, (0.5,) * 3)
        key(ob, "scale", 4, (1,) * 3)
        key(ob, "scale", end, (0,) * 3)
    return root


def comet():
    root = obj("Meteor", None, (0, 0, 0))
    for i in range(82):
        lag = i / 12
        ob = mote(root, ivory if i < 12 else (blue if i % 2 == 0 else gold), 0.042 if i else 0.08)
        drift = rand.uniform(-1, 1) * lag**2 * 0.004
        key(ob, "location", 1 + lag, (0.85, 0, 0.53))
        key(ob, "location", 17 + lag, (-0.85 + drift, 0, -0.54 + drift))
        key(ob, "scale", 1 + lag, (0,) * 3)
        key(ob, "scale", 7 + lag, (1 - lag * 0.14,) * 3)
        key(ob, "scale", 17 + lag, (0,) * 3)
    return root


plates = {"comet": comet(), "glass": chime(blue), "harp": chime(gold), "wisp": chime(violet)}
for name, root in plates.items():
    for other in plates.values():
        # Scale inactive plates at the root so visibility keyframes stay local.
        other.scale = (1,) * 3 if other == root else (0,) * 3
    scene.render.filepath = str(dest / name)
    bpy.ops.render.render(animation=True)
