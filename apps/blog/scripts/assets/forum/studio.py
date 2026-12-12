"""Small Blender 5.2 modelling vocabulary. +Z is up, the lens looks along +Y."""

from math import cos, pi, sin, tau

import bpy
from mathutils import Vector

scene = bpy.context.scene
V = Vector


def linear(hex):
    return tuple((int(hex[i : i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4))


def material(name, color, metallic=0, rough=0.46, flame=0, tooth=0):
    m = bpy.data.materials.new(name)
    nodes, links = m.node_tree.nodes, m.node_tree.links
    bs = nodes.get("Principled BSDF")
    value = (*linear(color), 1)
    m.diffuse_color = value
    bs.inputs["Base Color"].default_value = value
    bs.inputs["Metallic"].default_value = metallic
    bs.inputs["Roughness"].default_value = rough
    if flame:
        bs.inputs["Emission Color"].default_value = value
        bs.inputs["Emission Strength"].default_value = flame
    if tooth:
        n = nodes.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = tooth
        n.inputs["Detail"].default_value = 4
        bump = nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.36
        bump.inputs["Distance"].default_value = 0.013
        links.new(n.outputs["Fac"], bump.inputs["Height"])
        links.new(bump.outputs[0], bs.inputs["Normal"])
    return m


def obj(name, data, at, parent=None):
    ob = bpy.data.objects.new(name, data)
    scene.collection.objects.link(ob)
    ob.parent = parent
    ob.location = at
    return ob


def surface(name, points, faces, mat, parent=None, at=(0, 0, 0), smooth=False):
    data = bpy.data.meshes.new(name)
    data.from_pydata(points, [], faces)
    data.materials.append(mat)
    if smooth:
        data.polygons.foreach_set("use_smooth", [True] * len(data.polygons))
    return obj(name, data, at, parent)


def bevel(ob, width):
    if width:
        m = ob.modifiers.new("Chiselled rim", "BEVEL")
        m.width, m.segments = width, 3
        m.harden_normals = True
    return ob


def box(name, at, size, mat, parent=None, edge=0):
    x, y, z = (s / 2 for s in size)
    p = [(a, b, c) for c in (-z, z) for a, b in ((-x, -y), (x, -y), (x, y), (-x, y))]
    f = [(0, 3, 2, 1), (4, 5, 6, 7)] + [(i, (i + 1) % 4, (i + 1) % 4 + 4, i + 4) for i in range(4)]
    return bevel(surface(name, p, f, mat, parent, at), edge)


def connect(cols, rows, wrap=True):
    faces = []
    for j in range(rows - 1):
        for i in range(cols if wrap else cols - 1):
            u, v = j * cols + i, j * cols + (i + 1) % cols
            faces.append((u, v, v + cols, u + cols))
    return faces


def lathe(name, at, profile, mat, parent=None, n=64, flute=0):
    p = []
    for z, r in profile:
        for i in range(n):
            a = tau * i / n
            radius = r * (1 + flute * cos(20 * a))
            p.append((radius * cos(a), radius * sin(a), z))
    f = connect(n, len(profile))
    f.extend([tuple(reversed(range(n))), tuple(range(len(p) - n, len(p)))])
    return surface(name, p, f, mat, parent, at, True)


def orb(name, at, size, mat, parent=None, n=14):
    ob = lathe(
        name,
        at,
        [(sin(pi * (j / n - 0.5)) * size[2], cos(pi * (j / n - 0.5))) for j in range(n + 1)],
        mat,
        parent,
        n * 2,
    )
    ob.scale.x, ob.scale.y = size[:2]
    return ob


def wire(name, coords, r, mat, parent=None, closed=False):
    data = bpy.data.curves.new(name, "CURVE")
    data.dimensions = "3D"
    data.bevel_depth = r
    data.bevel_resolution = 2
    data.materials.append(mat)
    p = data.splines.new("POLY")
    p.points.add(len(coords) - 1)
    p.points.foreach_set("co", [q for co in coords for q in (*co, 1)])
    p.use_cyclic_u = closed
    return obj(name, data, (0, 0, 0), parent)


def hoop(name, r, thick, mat, parent, depth=0):
    return wire(
        name,
        [(r * cos(i * tau / 144), depth, r * sin(i * tau / 144)) for i in range(144)],
        thick,
        mat,
        parent,
        True,
    )


def light(name, at, color, watts, size, target=None, parent=None):
    data = bpy.data.lights.new(name, "AREA" if target else "POINT")
    ob = obj(name, data, at, parent)
    data.color = linear(color)
    data.energy = watts
    if target:
        data.shape = "DISK"
        data.size = size
        ob.rotation_euler = (V(target) - V(at)).to_track_quat("-Z", "Y").to_euler()
    else:
        data.shadow_soft_size = size
    return ob


def key(ob, prop, frame, value):
    setattr(ob, prop, value)
    ob.keyframe_insert(data_path=prop, frame=frame)


def optics(width, height, samples):
    scene.render.engine = "CYCLES"
    scene.render.fps = 24
    scene.render.resolution_percentage = 100
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.use_persistent_data = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.compression = 12
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "OPTIX"
    c = scene.cycles
    c.device = "GPU"
    c.samples = samples
    c.max_bounces = 3
    c.diffuse_bounces = 1
    c.glossy_bounces = 2
    c.sample_clamp_indirect = 4
    c.use_denoising = True
    c.denoiser = "OPTIX"
    c.use_adaptive_sampling = False
    scene.world = bpy.data.worlds.new("Twilight")
    scene.world.color = (0.017, 0.025, 0.069)


def bloom():
    tree = bpy.data.node_groups.new("Firelight", "CompositorNodeTree")
    scene.compositing_node_group = tree
    tree.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    src = tree.nodes.new("CompositorNodeRLayers")
    glow = tree.nodes.new("CompositorNodeGlare")
    glow.inputs["Type"].default_value = "Fog Glow"
    glow.inputs["Strength"].default_value = 0.94
    glow.inputs["Threshold"].default_value = 1.05
    glow.inputs["Size"].default_value = 0.6
    out = tree.nodes.new("NodeGroupOutput")
    tree.links.new(src.outputs["Image"], glow.inputs[0])
    tree.links.new(glow.outputs[0], out.inputs[0])
    scene.render.compositor_device = "GPU"
