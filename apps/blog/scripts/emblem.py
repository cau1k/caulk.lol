"""Bake the moonlit emerald footer mark from its original SVG with Blender and ImageMagick.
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


def emerald(name, color, roughness, curvature, coat):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    nodes = material.node_tree.nodes
    links = material.node_tree.links
    shader = nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Metallic"].default_value = 0.96
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Coat Weight"].default_value = coat
    shader.inputs["Coat Roughness"].default_value = 0.12

    # A shallow convex polish across the SVG's front catches the studio strips
    # progressively from brow to cheek as the casting turns under the moonlight.
    coords = nodes.new("ShaderNodeTexCoord")
    centered = nodes.new("ShaderNodeVectorMath")
    centered.operation = "SUBTRACT"
    centered.inputs[1].default_value = (0.52, 0.56, 0.5)
    links.new(coords.outputs["Generated"], centered.inputs[0])
    profile = nodes.new("ShaderNodeVectorMath")
    profile.operation = "MULTIPLY"
    profile.inputs[1].default_value = (1.25, 0.92, 0)
    links.new(centered.outputs[0], profile.inputs[0])
    radius = nodes.new("ShaderNodeVectorMath")
    radius.operation = "DOT_PRODUCT"
    links.new(profile.outputs[0], radius.inputs[0])
    links.new(profile.outputs[0], radius.inputs[1])
    polish = nodes.new("ShaderNodeBump")
    polish.invert = True
    polish.inputs["Strength"].default_value = 0.9
    polish.inputs["Distance"].default_value = curvature
    links.new(radius.outputs["Value"], polish.inputs["Height"])
    links.new(polish.outputs["Normal"], shader.inputs["Normal"])
    links.new(polish.outputs["Normal"], shader.inputs["Coat Normal"])
    return material


mark.data.materials.clear()
mark.data.materials.append(emerald("Polished emerald", (0.14, 0.73, 0.39), 0.145, 0.27, 0.47))

# The source draws the hair and facial features as disconnected engraved strokes.
# Trace their outside profile at each height to cast one continuous cast blank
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
casting = bpy.data.objects.new("Patinated recess", back)
bpy.context.collection.objects.link(casting)
casting.parent = mark
back.materials.append(emerald("Patinated emerald", (0.022, 0.16, 0.095), 0.26, 0.40, 0.20))

scene = bpy.context.scene
bpy.ops.object.camera_add(location=(0, -8, 0.28))
camera = bpy.context.object
camera.rotation_euler = (-camera.location).to_track_quat("-Z", "Y").to_euler()
camera.data.type = "ORTHO"
camera.data.ortho_scale = 2.20
scene.camera = camera


def softbox(location, power, color, width, length, roll=0):
    bpy.ops.object.light_add(type="AREA", location=location)
    light = bpy.context.object
    light.rotation_euler = (-light.location).to_track_quat("-Z", "Y").to_euler()
    light.rotation_euler.rotate_axis("Z", math.radians(roll))
    light.data.shape = "RECTANGLE"
    light.data.size = width
    light.data.size_y = length
    light.data.energy = power
    light.data.color = color


# Narrow raking reflections travel across the cast relief. Broader overhead
# moonlight and a green bounce keep the sidewalls legible against either site theme.
softbox((-2.2, -2.8, 3.6), 560, (0.80, 0.94, 1.0), 2.4, 4.2, 20)
softbox((-0.65, -3.7, 0.85), 320, (0.91, 1.0, 1.0), 0.60, 4.8, -36)
softbox((2.8, -1.2, 1.7), 680, (0.73, 1.0, 0.95), 0.72, 3.4, 9)
softbox((1.7, 2.3, -0.65), 460, (0.45, 1.0, 0.69), 1.1, 3.4)
softbox((-3.3, 0.4, -0.35), 250, (0.65, 1.0, 0.88), 1.0, 2.3, -12)
scene.world = bpy.data.worlds.new("Moonlit studio")
scene.world.color = (0.15, 0.21, 0.19)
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
