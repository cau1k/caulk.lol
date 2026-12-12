"""Render moonlit volume scattering on a separate, looping sky plate."""

import sys
from math import cos, pi, sin, tau
from pathlib import Path

import bpy

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))
bpy.ops.wm.read_factory_settings(use_empty=True)
from studio import box, key, light, obj, optics, scene

dest = Path(sys.argv[sys.argv.index("--") + 1])
dest.mkdir(exist_ok=True, parents=True)
optics(448, 192, 66)
scene.world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0
scene.render.film_transparent = False
scene.render.image_settings.color_mode = "RGBA"
scene.cycles.volume_bounces = 1
scene.cycles.volume_step_rate = 0.5
scene.frame_end = 40
camera = obj("Cloudbank", bpy.data.cameras.new("Cloudbank"), (0, -6, 0))
scene.camera = camera
camera.rotation_euler = (pi / 2, 0, 0)
camera.data.type = "ORTHO"
camera.data.ortho_scale = 4.2

mat = bpy.data.materials.new("Lunar vapour")
nodes = mat.node_tree.nodes
nodes.remove(nodes["Principled BSDF"])
connect = mat.node_tree.links.new


def vector(operation, a, b):
    node = nodes.new("ShaderNodeVectorMath")
    node.operation = operation
    connect(a, node.inputs[0])
    node.inputs[1].default_value = b
    return node


def math(operation, a, b):
    node = nodes.new("ShaderNodeMath")
    node.operation = operation
    connect(a, node.inputs[0])
    if isinstance(b, float):
        node.inputs[1].default_value = b
    else:
        connect(b, node.inputs[1])
    return node.outputs[0]


coords = nodes.new("ShaderNodeTexCoord").outputs["Object"]
# The turbulent field sits inside an ellipsoidal falloff so that even a
# bright rim fades to transparency well inside the rendered rectangle.
body = vector("MULTIPLY", coords, (0.51, 1.42, 1.42))
length = nodes.new("ShaderNodeVectorMath")
length.operation = "LENGTH"
connect(body.outputs[0], length.inputs[0])
r = length.outputs["Value"]
current = vector("MULTIPLY", coords, (0.89, 1.28, 1.55))
drift = vector("ADD", current.outputs[0], (0, 0, 0))
eddies = nodes.new("ShaderNodeTexNoise")
eddies.noise_dimensions = "4D"
eddies.inputs["Scale"].default_value = 2.3
eddies.inputs["Detail"].default_value = 6.2
eddies.inputs["Roughness"].default_value = 0.59
eddies.inputs["Distortion"].default_value = 0.56
connect(drift.outputs[0], eddies.inputs["Vector"])
for f in range(41):
    phase = tau * f / 40
    # Take a closed path through the noise. A passing crest condenses
    # and evaporates rather than replaying the same frames backwards.
    key(
        drift.inputs[1],
        "default_value",
        f + 1,
        (0.065 * cos(phase), 0.022 * sin(phase), 0),
    )
    key(eddies.inputs["W"], "default_value", f + 1, 0.17 * sin(phase))
edge = math("MULTIPLY", math("MULTIPLY", r, r), 0.267)
density = math("SUBTRACT", eddies.outputs["Fac"], math("ADD", edge, 0.408))
cloud = nodes.new("ShaderNodeVolumeScatter")
cloud.inputs["Color"].default_value = (0.86, 0.89, 1, 1)
cloud.inputs["Anisotropy"].default_value = 0.39
connect(math("MULTIPLY", math("MAXIMUM", density, 0.0), 34.0), cloud.inputs["Density"])
connect(cloud.outputs[0], nodes["Material Output"].inputs["Volume"])
box("Condensation", (0, 0, 0), (4.18, 1.74, 1.78), mat)
light("Silver", (0.76, 1.22, 1.04), "99beff", 94, 0.66, (0.2, 0, 0.15))
light("Dusk", (-1.53, -0.34, -0.25), "7541ff", 35, 0.8, (-0.58, 0, 0))
light("Reflected flame", (1.5, 0.36, -0.48), "ffb476", 36, 0.58)
light("Ice", (-0.78, 0.84, 0.31), "21acff", 42, 0.25)
scene.render.filepath = "//renders/cloud"
scene.frame_set(1)
if "render" in sys.argv:
    bpy.ops.wm.save_as_mainfile(filepath=str(dest / "clouds.blend"), compress=True)
    scene.render.filepath = str(dest / "cloud")
    bpy.ops.render.render(animation=True)
else:
    for frame in [1, 12, 22, 33]:
        scene.frame_set(frame)
        scene.render.filepath = str(dest / f"billow{frame}.png")
        bpy.ops.render.render(write_still=True)
