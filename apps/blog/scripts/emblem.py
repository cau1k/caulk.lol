"""Bake the Aristotle logo's stepped turn. Run with Blender and ImageMagick:
blender -b --factory-startup --python apps/blog/scripts/emblem.py
"""
import math
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy
from mathutils import Matrix, Vector

media = Path(__file__).resolve().parents[1] / "public" / "media"
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_curve.svg(filepath=str(media / "aristotle.svg"))
mark = next(obj for obj in bpy.context.scene.objects if obj.type == "CURVE")
center = sum((Vector(point) for point in mark.bound_box), Vector()) / 8
height = mark.dimensions.y
mark.data.transform(Matrix.Translation(-center))
mark.data.extrude = height * 0.043
mark.data.bevel_depth = height * 0.003
mark.data.bevel_resolution = 3
mark.data.resolution_u = 8

scene = bpy.context.scene
bpy.ops.object.camera_add(location=(0, -height * 4, height * 0.28))
camera = bpy.context.object
camera.rotation_euler = (-camera.location).to_track_quat("-Z", "Y").to_euler()
camera.data.type = "ORTHO"
camera.data.ortho_scale = height * 1.10
camera.data.clip_start = height * 0.1
scene.camera = camera
scene.render.engine = "BLENDER_WORKBENCH"
scene.display.render_aa = "16"
shading = scene.display.shading
shading.light = "MATCAP"
shading.studio_light = "clay_studio.exr"
shading.color_type = "SINGLE"
shading.single_color = (0.92, 0.92, 0.92)
shading.show_specular_highlight = True
shading.show_cavity = True
shading.cavity_type = "WORLD"
shading.cavity_ridge_factor = 1.2
shading.cavity_valley_factor = 1.0
scene.render.film_transparent = True
scene.render.resolution_x = scene.render.resolution_y = 256
scene.render.resolution_percentage = 100
scene.render.image_settings.color_mode = "RGBA"
scene.view_settings.view_transform = "Standard"

with TemporaryDirectory() as directory:
    frames = []
    for frame in range(16):
        mark.rotation_euler = (math.pi / 2, 0, math.radians(12 + frame * 360 / 16))
        filename = str(Path(directory) / f"{frame:02d}.png")
        frames.append(filename)
        scene.render.filepath = filename
        bpy.ops.render.render(write_still=True)

    # Bake the lighting into alpha. CSS supplies the site's current brand color.
    subprocess.run([
        "magick", *frames, "+append", "-colorspace", "sRGB", "-grayscale", "Rec709Luma",
        "-channel", "A", "-fx", "a*min(1,1.12*r)", "+dither", "-posterize", "32",
        "+channel", "-channel", "RGB", "-evaluate", "set",
        "100%", "+channel", "-define", "webp:lossless=true", str(media / "aristotle-turn.webp"),
    ], check=True)
