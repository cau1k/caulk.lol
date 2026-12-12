"""A thin, wind-sheared layer of mist lit by the moon and the braziers."""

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
optics(448, 192, 96)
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


def noise(field, scale, detail):
    tex = nodes.new("ShaderNodeTexNoise")
    tex.noise_dimensions = "4D"
    tex.inputs["Scale"].default_value = scale
    tex.inputs["Detail"].default_value = detail
    tex.inputs["Roughness"].default_value = 0.54
    connect(field, tex.inputs["Vector"])
    return tex


coords = nodes.new("ShaderNodeTexCoord").outputs["Object"]
# Bend an entire stratum first. The faster turbulence inside it is
# stretched along the wind, producing breaks and fine horizontal filaments.
current = vector("MULTIPLY", coords, (0.84, 0.52, 1.24))
drift = vector("ADD", current.outputs[0], (0, 0, 0))
shear = noise(drift.outputs[0], 1.26, 4.5)
offset = vector("SUBTRACT", shear.outputs["Color"], (0.5, 0.5, 0.5))
bend = vector("MULTIPLY", offset.outputs[0], (0.11, 0.32, 1.30))
layer = vector("ADD", coords, (0, 0, 0))
connect(bend.outputs[0], layer.inputs[1])
strands = vector("MULTIPLY", layer.outputs[0], (0.47, 0.62, 4.5))
eddies = noise(strands.outputs[0], 2.25, 5.6)
for f in range(41):
    phase = tau * f / 40
    key(drift.inputs[1], "default_value", f + 1, (0.145 * cos(phase), 0, 0.038 * sin(phase)))
    key(shear.inputs["W"], "default_value", f + 1, 0.089 * sin(phase))
    key(eddies.inputs["W"], "default_value", f + 1, 0.14 * cos(phase))

# Keep both the fine strands and their diffuse halo clear of the tile
# boundary. The falloff follows the warped layer so no flat edge is lit.
body = vector("MULTIPLY", layer.outputs[0], (0.49, 1.37, 2.54))
length = nodes.new("ShaderNodeVectorMath")
length.operation = "LENGTH"
connect(body.outputs[0], length.inputs[0])
r = length.outputs["Value"]
edge = math("MULTIPLY", math("MULTIPLY", r, r), 0.20)
density = math("SUBTRACT", eddies.outputs["Fac"], math("ADD", edge, 0.484))
fade = math("MAXIMUM", math("SUBTRACT", math("MULTIPLY", r, -1.0), -1.0), 0.0)
wisps = math("MULTIPLY", math("MAXIMUM", density, 0.0), 7.6)
halo = math("MULTIPLY", fade, 0.078)
cloud = nodes.new("ShaderNodeVolumeScatter")
cloud.inputs["Color"].default_value = (0.85, 0.93, 1, 1)
cloud.inputs["Anisotropy"].default_value = 0.29
connect(math("ADD", wisps, halo), cloud.inputs["Density"])
connect(cloud.outputs[0], nodes["Material Output"].inputs["Volume"])
box("Condensation", (0, 0, 0), (4.18, 1.74, 1.78), mat)
light("Silver", (0.68, 1.32, 0.56), "c0d9ff", 78, 0.88, (0.2, 0, 0.15))
light("Dusk", (-1.57, -0.34, -0.25), "786de0", 16, 0.94, (-0.58, 0, 0))
light("Reflected flame", (1.5, 0.36, -0.48), "ffc794", 20, 0.87)
light("Ice", (-0.78, 0.84, 0.31), "52b5ff", 32, 0.53)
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
