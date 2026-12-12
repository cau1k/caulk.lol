"""Build the two Roman forum camera loops. See the archive README for commands."""

import hashlib
import sys
from pathlib import Path

import bpy

here = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(here))
bpy.ops.wm.read_factory_settings(use_empty=True)
from math import sin, tau

from attention import background
from capitol import armillary, fire_bowl, forum, lunar, pendant, rand, torch_material
from marble import table
from studio import V, bloom, box, key, light, linear, material, obj, optics, orb, scene
from thinker import senator

args = sys.argv[sys.argv.index("--") + 1 :]
scan, destination = map(Path, args[:2])
assert hashlib.md5(scan.read_bytes()).hexdigest() == "d36d7a13bf45c2023637f52a4a1fc3fc"
destination.mkdir(parents=True, exist_ok=True)
tall = "portrait" in args
finish = "render" in args
end = 192
scene.frame_start = 1
scene.frame_end = end
w, h = (864, 1440) if tall else (1728, 1080)
optics(
    w if finish or "save" in args else int(w * 0.625),
    h if finish or "save" in args else int(h * 0.625),
    12 if finish or "save" in args else 7,
)

gold = material("Aurum", "fcb14d", 0.79, 0.27, tooth=37)
lightgold = material("Polished edge", "ffdd83", 0.69, 0.21, flame=0.3)
wine = material("Tyrian wool", "6d0b24", 0.03, 0.71, tooth=135)
marble = material("Luna marble", "eedecb", 0.42, 0.48)
stone = material("Porphyry", "292539", 0.21, 0.48, tooth=35)
distant = material("Travertine", "2a2744", 0.04, 0.7)
metal = material("Aged bronze", "785142", 0.72, 0.27, tooth=43)
blue = material("Lapis", "063277", 0.28, 0.36)
glow = material("Solar inlay", "e6a54a", 0.74, 0.26, 0.59)
heart = material("Cinders", "ff6815", 0, 0.6, 3.75)
flame = torch_material(end)
gem = material("Sapphire", "42faff", 0.5, 0.26, 2.6)

figure = senator(scan, marble, wine, gold, lightgold)
table(gold, tall)
forum(stone, gold, distant, heart)
armillary(end, gold, glow, blue)
for sign in (-1, 1):
    if not tall:
        pendant(sign, end, gold, gem)
    fire_bowl(
        (
            sign * (1.28 if not tall else 0.608),
            -0.53 if not tall else -1.19,
            0.413 if not tall else 0.55,
        ),
        end,
        metal,
        gold,
        heart,
        flame,
        0.78 if not tall else 0.465,
    )


# The night sky is a luminous, two-frequency noise field behind the real colonnade.
def night():
    sky = material("Indigo ether", "112044")
    n = sky.node_tree.nodes
    links = sky.node_tree.links
    out = n["Material Output"]
    coords = n.new("ShaderNodeTexCoord")
    add = n.new("ShaderNodeMath")
    add.operation = "ADD"
    for i, size in enumerate([6, 20]):
        cloud = n.new("ShaderNodeTexNoise")
        cloud.inputs["Scale"].default_value = size
        cloud.inputs["Roughness"].default_value = 0.73
        cloud.inputs["Detail"].default_value = 8
        links.new(coords.outputs["Generated"], cloud.inputs["Vector"])
        links.new(cloud.outputs["Fac"], add.inputs[i])
    half = n.new("ShaderNodeMath")
    half.operation = "MULTIPLY"
    links.new(add.outputs[0], half.inputs[0])
    half.inputs[1].default_value = 0.5
    ramp = n.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.36
    ramp.color_ramp.elements[0].color = (*linear("020321"), 1)
    ramp.color_ramp.elements[1].position = 0.645
    ramp.color_ramp.elements[1].color = (*linear("35cfff"), 1)
    for val, color in [(0.49, "05153a"), (0.56, "134886")]:
        ramp.color_ramp.elements.new(val).color = (*linear(color), 1)
    e = n.new("ShaderNodeEmission")
    e.inputs[1].default_value = 0.81
    links.new(half.outputs[0], ramp.inputs[0])
    links.new(ramp.outputs[0], e.inputs[0])
    links.new(e.outputs[0], out.inputs[0])
    return sky


sky = box("Firmament", (0, 12, 3), (21, 0.03, 11), night())
sky.visible_diffuse = False
sky.visible_glossy = False
sky.visible_shadow = False
stars = material("Starlight", "b6eaff", 0, 0.4, 3.2)
for i in range(780):
    x, z = rand.uniform(-6.3, 6.3), rand.uniform(1.12, 5.4)
    r = 0.0020 + 0.007 * rand.random() ** 3
    ob = orb("Star", (x, 10, z), (r,) * 3, stars, n=4)
    if i % 6 == 0:
        for j in range(9):
            f = r * (1.35 + 0.86 * sin(i + tau * j / 8))
            key(ob, "scale", 1 + j * 24, (f, f, f / r))
moon = material("Luna", "87b2ee", 0, 0.66, 2.02)
lunar(moon)
luna = orb(
    "Luna", (2.34 if not tall else -1.19, 7, 3.33 if not tall else 3.68), (0.223,) * 3, moon, n=46
)
luna.visible_diffuse = False
luna.visible_glossy = False
light("Lunar disc", luna.location + V((0, -0.5, 0)), "7bdfff", 50, 0.5)

light("Chiaroscuro", (-2.15, -2.6, 3.4), "ffb965", 130, 0.97, (0, 0, 1.25))
light("Moon rim", (1.3, 0.8, 2.12), "65dfff", 200, 1.2, (0, -0.6, 1.3))
light("Upper rim", (-1.21, 0.65, 1.75), "6387ff", 166, 0.73, (0, 0, 1.12))
light("Face", (1.18, -1.62, 1.54), "ffd89a", 35, 0.48, (0.3, -0.4, 1.54))
light("Hem", (-0.25, -1.36, 0.58), "49bdff", 3, 0.2)
light("Sky", (0, 3.5, 3.8), "6885ff", 231, 3.1, (0, 5.5, 1))

cam = obj(
    "Atrium • portrait" if tall else "Atrium • wide", bpy.data.cameras.new("Lens"), (0, -5.7, 0.65)
)
scene.camera = cam
cam.data.sensor_fit = "VERTICAL"
cam.data.sensor_height = 24
# The actor uses this same viewpoint in a square gate. A fixed lens lets
# the visitor steer him independently of the surrounding eight-second loop.
cam.location = (0, -5.465, 0.71)
cam.rotation_euler = (V((0, -0.37, 0.86)) - cam.location).to_track_quat("-Z", "Y").to_euler()
cam.data.lens = 38 if tall else 46
cam.data.dof.use_dof = True
cam.data.dof.focus_distance = 5.13
cam.data.dof.aperture_fstop = 9
cam.data.dof.aperture_blades = 9
bloom()
scene.frame_set(1)
if "save" in args:
    scene.render.filepath = "//renders/frame"
    for area in bpy.context.screen.areas:
        if area.type == "VIEW_3D":
            area.spaces.active.region_3d.view_perspective = "CAMERA"
            area.spaces.active.overlay.show_overlays = False
            area.spaces.active.shading.color_type = "MATERIAL"
    credit = bpy.data.texts.new("Attribution")
    credit.write(
        "The Thinker by Auguste Rodin. Scan by Rigsters, CC BY 4.0.\n"
        "https://zenodo.org/records/10328263\n"
        "https://creativecommons.org/licenses/by/4.0/\n"
        "Reposed, dressed, relit and animated for caulk.lol/skills.\n"
    )
    credit.use_fake_user = True
    bpy.ops.outliner.orphans_purge(do_recursive=True)
    bpy.ops.file.pack_all()
    if "actor" not in args:
        bpy.ops.wm.save_as_mainfile(filepath=str(destination / "forum.blend"), compress=True)
if "actor" in args:
    from attention import render

    render(figure, cam, destination, finish)
elif finish:
    scene.render.filepath = str(destination / "still.png")
    bpy.ops.render.render(write_still=True)
    # Retain the seated figure in reflective, shadow and indirect rays.
    background(figure, cam)
    scene.render.filepath = str(destination / "frame")
    bpy.ops.render.render(animation=True)
elif "save" not in args:
    for f in [1, 88] if "both" in args else [1]:
        scene.frame_set(f)
        scene.render.filepath = str(destination / f"test{f}.png")
        bpy.ops.render.render(write_still=True)
