"""Render transparent inventory portraits from the shipped glTF. Run in Blender."""

from pathlib import Path

import bpy
from mathutils import Vector

media = Path(__file__).resolve().parents[3] / "public/media/skills"
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(media / "oracle.glb"), import_pack_images=False)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 12
scene.render.film_transparent = True
scene.render.resolution_x = scene.render.resolution_y = 112
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.quality = 96
scene.view_settings.view_transform = "Standard"
scene.world = bpy.data.worlds.new("Skylight")
scene.world.use_nodes = True
scene.world.node_tree.nodes["Background"].inputs["Color"].default_value = (
    0.28,
    0.30,
    0.47,
    1,
)
scene.world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.8

camera = bpy.data.cameras.new("Inventory")
camera.type = "ORTHO"
camera.ortho_scale = 1.48
scene.camera = bpy.data.objects.new("Inventory camera", camera)
scene.collection.objects.link(scene.camera)
# Import converts glTF Y-up to Blender Z-up. View the front relief from slightly above its right shoulder.
scene.camera.location = (1.8, -5, 1.0)
scene.camera.rotation_euler = (
    (-scene.camera.location).to_track_quat("-Z", "Y").to_euler()
)
for pos, power, color in [
    ((-3, -4, 4), 400, (1, 0.89, 0.67)),
    ((3, 1, 2), 320, (0.64, 0.64, 1)),
    ((2, -2, 0.5), 90, (0.70, 0.98, 1)),
]:
    light = bpy.data.lights.new("Softbox", "AREA")
    light.energy, light.color, light.shape, light.size = power, color, "DISK", 4
    obj = bpy.data.objects.new("Softbox", light)
    scene.collection.objects.link(obj)
    obj.location = pos
    obj.rotation_euler = (-Vector(pos)).to_track_quat("-Z", "Y").to_euler()

for pivot, filename in [("Quill", "feather"), ("Kithara", "kithara")]:
    camera.ortho_scale = 1.56 if pivot == "Quill" else 1.48
    parts = set(bpy.data.objects[pivot].children_recursive)
    for obj in scene.objects:
        if obj.type == "MESH":
            obj.hide_render = obj not in parts
    scene.render.filepath = str(media / (filename + ".webp"))
    bpy.ops.render.render(write_still=True)
