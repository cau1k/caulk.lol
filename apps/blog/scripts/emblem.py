"""Bake the silver footer mark from its original SVG with Blender and ImageMagick.
blender -b --factory-startup --python apps/blog/scripts/emblem.py
"""
import math
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory
from statistics import median

import bpy
from mathutils import Matrix, Vector, geometry

media = Path(__file__).resolve().parents[1] / "public" / "media"
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_curve.svg(filepath=str(media / "aristotle.svg"))
mark = next(obj for obj in bpy.context.scene.objects if obj.type == "CURVE")
center = sum((Vector(point) for point in mark.bound_box), Vector()) / 8
height = mark.dimensions.y
mark.data.transform(Matrix.Translation(-center))
# Work at a consistent physical scale when the original viewBox or import DPI changes.
mark.data.transform(Matrix.Scale(2 / height, 4))
# Blender scales the radius of each Bézier point along with the outline.
# Restore unit radii so the casting has its specified extrusion and bevel.
for spline in mark.data.splines:
    for point in spline.bezier_points:
        point.radius = 1
mark.data.extrude = 0.093
mark.data.bevel_depth = 0.0068
mark.data.bevel_resolution = 3
mark.data.resolution_u = 8


def silver(name, color, roughness):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    shader = material.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Metallic"].default_value = 0.91
    shader.inputs["Roughness"].default_value = roughness
    # Broad shallow variations catch the softboxes like chased, polished silver.
    surface = material.node_tree.nodes.new("ShaderNodeTexNoise")
    surface.inputs["Scale"].default_value = 1.8
    surface.inputs["Detail"].default_value = 1
    bump = material.node_tree.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.4
    bump.inputs["Distance"].default_value = 0.10
    material.node_tree.links.new(surface.outputs["Fac"], bump.inputs["Height"])
    material.node_tree.links.new(bump.outputs["Normal"], shader.inputs["Normal"])
    return material


mark.data.materials.clear()
mark.data.materials.append(silver("Raised silver", (0.72, 0.82, 0.92), 0.24))

# The source draws the hair and facial features as disconnected engraved strokes.
# Trace their outside profile at each height to cast one continuous silver blank
# beneath the raised details; the relief remains readable on both sides.
rows = [[] for _ in range(361)]
for spline in mark.data.splines:
    points = list(spline.bezier_points)
    for a, b in zip(points, points[1:] + points[:1]):
        arc = geometry.interpolate_bezier(a.co, a.handle_right, b.handle_left, b.co, 9)
        for a, b in zip(arc, arc[1:]):
            if a.y > b.y:
                a, b = b, a
            if b.y == a.y:
                continue
            start = max(0, math.ceil((a.y + 1) * 180))
            end = min(len(rows), math.ceil((b.y + 1) * 180))
            for index in range(start, end):
                y = index / 180 - 1
                rows[index].append(a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y))

samples = [(index / 180 - 1, min(xs), max(xs)) for index, xs in enumerate(rows) if xs]
# Build the front and back in horizontal strips. Closely spaced or acute points
# in this lettering would otherwise produce spurs when a 2D curve is beveled.
vertices = []
faces = []
for index, (y, left, right) in enumerate(samples):
    # Bridge the small break between the neck contour and the shoulder stroke.
    neighbors = samples[max(0, index - 7):index + 8]
    bridged = median(row[1] for row in neighbors)
    if left - bridged > 0.10:
        left = bridged
    for z in (0.074, -0.074):
        vertices.extend([(left, y, z), (right, y, z)])
    if index == 0:
        faces.append((0, 2, 3, 1))
        continue
    p = (index - 1) * 4
    q = index * 4
    faces.extend([(p, p + 1, q + 1, q), (p + 2, q + 2, q + 3, p + 3),
                  (p, q, q + 2, p + 2), (p + 1, p + 3, q + 3, q + 1)])
q = (len(samples) - 1) * 4
faces.append((q, q + 1, q + 3, q + 2))
back = bpy.data.meshes.new("Bust profile")
back.from_pydata(vertices, [], faces)
back.update()
casting = bpy.data.objects.new("Recessed silver", back)
bpy.context.collection.objects.link(casting)
casting.parent = mark
back.materials.append(silver("Recessed silver", (0.095, 0.125, 0.175), 0.38))

scene = bpy.context.scene
bpy.ops.object.camera_add(location=(0, -8, 0.28))
camera = bpy.context.object
camera.rotation_euler = (-camera.location).to_track_quat("-Z", "Y").to_euler()
camera.data.type = "ORTHO"
camera.data.ortho_scale = 2.20
scene.camera = camera


def softbox(location, power, color, width, length):
    bpy.ops.object.light_add(type="AREA", location=location)
    light = bpy.context.object
    light.rotation_euler = (-light.location).to_track_quat("-Z", "Y").to_euler()
    light.data.shape = "RECTANGLE"
    light.data.size = width
    light.data.size_y = length
    light.data.energy = power
    light.data.color = color


# Long luminous cards leave distinct reflections in each turned bevel.
softbox((-2.3, -3.1, 3.4), 560, (0.70, 0.84, 1.0), 2.2, 5)
softbox((2.5, -1.7, 2.3), 520, (0.86, 0.95, 1.0), 1.2, 3.5)
softbox((0, -5, 1.25), 88, (0.72, 0.82, 1.0), 3.5, 2.5)
softbox((2.5, 2, -0.6), 500, (0.52, 0.71, 1.0), 1.5, 3)
softbox((-3.2, -0.4, -0.1), 85, (0.89, 0.88, 0.81), 1.0, 2.5)
scene.world = bpy.data.worlds.new("Moonlit studio")
scene.world.color = (0.23, 0.26, 0.32)
scene.render.engine = "CYCLES"
scene.cycles.samples = 16
scene.cycles.use_denoising = True
scene.render.film_transparent = True
scene.render.resolution_x = scene.render.resolution_y = 256
scene.render.resolution_percentage = 100
scene.render.image_settings.color_mode = "RGBA"
scene.view_settings.view_transform = "AgX"

with TemporaryDirectory() as directory:
    frames = []
    for frame in range(48):
        mark.rotation_euler = (math.pi / 2, 0, frame * math.tau / 48)
        filename = str(Path(directory) / f"{frame:02d}.png")
        frames.append(filename)
        scene.render.filepath = filename
        bpy.ops.render.render(write_still=True)

    # A compact 8x6 atlas stays within mobile texture limits at double density.
    subprocess.run([
        "magick", "montage", *frames, "-tile", "8x6", "-geometry", "+0+0",
        "-background", "none", "-alpha", "on", "-quality", "88",
        "-define", "webp:method=6", "-define", "webp:alpha-quality=90",
        str(media / "aristotle-turn.webp"),
    ], check=True)
    # An exact lossless crop supplies the settled pose without fetching the atlas.
    subprocess.run([
        "magick", str(media / "aristotle-turn.webp"), "-crop", "256x256+0+0", "+repage",
        "-define", "webp:lossless=true", str(media / "aristotle-front.webp"),
    ], check=True)
