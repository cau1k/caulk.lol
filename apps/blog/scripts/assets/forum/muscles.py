"""Editable fibre guides and their pose-dependent relief on the marble."""

from collections import defaultdict
from math import cos, pi, sin, tau

import bpy
import numpy as np
from fibres import paths
from skeleton import mm
from skin import front, origin, side, up
from studio import connect, material, scene, surface
from thinker import smooth


def corrective(mesh, rig, name, delta, channel):
    if not mesh.data.shape_keys:
        mesh.shape_key_add(name="Rest")
    shape = mesh.shape_key_add(name=name, from_mix=False)
    coords = np.empty(len(shape.data) * 3, dtype=np.float32)
    shape.data.foreach_get("co", coords)
    coords += delta.ravel()
    shape.data.foreach_set("co", coords)
    # Native Blender drivers keep working in the packed .blend without Python.
    driver = shape.driver_add("value").driver
    driver.type = "AVERAGE"
    variable = driver.variables.new()
    variable.type = "SINGLE_PROP"
    variable.targets[0].id = rig
    variable.targets[0].data_path = f'["{channel}"]'


def muscle(collection, rig, materials, path, points):
    name, channel, start, end, size, a, b, c = path
    tendon = "tendon" in name
    a, b, c = mm(a), mm(b), mm(c)
    # Fit a quadratic through the three measured points. Parallel transport
    # the cross section so the fibres do not twist at a vertical tangent.
    ctrl = 2 * b - 0.5 * (a + c)
    normal = (c - a).orthogonal().normalized()
    vertices, pulse = [], []
    relief = np.zeros(len(points))
    rings, sides = 17, 10
    for j in range(rings):
        t = j / (rings - 1)
        center = (1 - t) ** 2 * a + 2 * t * (1 - t) * ctrl + t * t * c
        tangent = ((1 - t) * (ctrl - a) + t * (c - ctrl)).normalized()
        binormal = tangent.cross(normal).normalized()
        normal = binormal.cross(tangent)
        belly = sin(pi * t) ** 1.45
        radius = 0.001 * size * ((0.7 + 0.3 * belly) if tendon else (0.13 + 0.87 * belly))
        for i in range(sides):
            v = normal * cos(tau * i / sides) + binormal * 0.79 * sin(tau * i / sides)
            vertices.append(center + radius * v)
            pulse.append(v * radius * belly * (0.03 if tendon else 0.106))
        # Project a soft ridge onto nearby skin. Retain the widest envelope
        # per control to avoid summing ten tendon displacements at the wrist.
        distance = np.sum((points - np.array(center)) ** 2, axis=1)
        width = radius + (0.012 if tendon else 0.02)
        value = np.exp(-distance / width**2) * (0.25 + 0.75 * belly)
        relief = np.maximum(relief, value * (0.0019 if tendon else 0.008))
    triangles = connect(sides, rings)
    triangles.extend(
        [tuple(reversed(range(sides))), tuple(range((rings - 1) * sides, rings * sides))]
    )
    fibre = surface(name, vertices, triangles, materials[0], rig.parent, smooth=True)
    collection.objects.link(fibre)
    scene.collection.objects.unlink(fibre)
    fibre.data.materials.append(materials[1])
    for face in fibre.data.polygons:
        if tendon or not (2 <= face.index // sides < rings - 3):
            face.material_index = 1
    groups = (fibre.vertex_groups.new(name=start), fibre.vertex_groups.new(name=end))
    for j in range(rings):
        share = smooth(j / (rings - 1))
        section = list(range(j * sides, (j + 1) * sides))
        groups[0].add(section, 1 - share, "REPLACE")
        groups[1].add(section, share, "REPLACE")
    mod = fibre.modifiers.new("Attachments", "ARMATURE")
    mod.object = rig
    mod.use_deform_preserve_volume = True
    corrective(fibre, rig, "Contraction", np.array(pulse), channel)
    return relief


def expression(stone, rig, p, weights):
    # The eyelids and brows are cast into the skull. Lift the upper arches,
    # soften the lower lids and pull the mouth corners slightly into a vowel.
    u, h, d = ((p - origin) @ np.stack((side, up, front)).T).T

    def area(x, y, z, width, height, depth):
        return np.exp(
            -(((u - x) / width) ** 2) - ((h - y) / height) ** 2 - ((d - z) / depth) ** 2
        )

    eyes = np.zeros(len(p))
    blink = np.zeros(len(p))
    for x, y, z in [(-0.067, 0.116, -0.021), (0.047, 0.128, -0.035)]:
        eyes += 0.003 * area(x, y + 0.009, z, 0.032, 0.015, 0.038)
        eyes -= 0.0016 * area(x, y - 0.012, z, 0.033, 0.012, 0.038)
        blink -= 0.011 * area(x, y + 0.010, z, 0.035, 0.014, 0.038)
        blink += 0.004 * area(x, y - 0.011, z, 0.034, 0.012, 0.039)
    for x, y, z in [(-0.066, 0.143, 0.007), (0.039, 0.155, 0.002)]:
        eyes += 0.005 * area(x, y, z, 0.041, 0.021, 0.036)
    eyelids = (eyes * weights["Skull"])[:, None]
    corrective(stone, rig, "Eyebrows and upper lids", eyelids * up, "Look")
    corrective(stone, rig, "Lid compression", (blink * weights["Skull"])[:, None] * up, "Blink")
    cheeks = np.zeros_like(p)
    for sign in (-1, 1):
        patch = area(0.046 * sign, 0.009, -0.017, 0.026, 0.035, 0.031)
        cheeks += patch[:, None] * (0.003 * side * sign - 0.002 * up + 0.001 * front)
    face = (weights["Mandible"] + weights["Skull"])[:, None]
    corrective(stone, rig, "Lip corners", cheeks * face, "Voice")


def model(stone, rig, p, weights):
    channels = ("Blink", "Look", "Brace", "Support", "Release", "Grip", "Voice")
    for channel in channels:
        rig[channel] = 0.0
        rig.id_properties_ui(channel).update(min=0, max=1)
    # Toggle this collection and hide the cast in the viewport to inspect
    # the fibres. Never let the guides cast shadows through the stone.
    group = bpy.data.collections.new("Muscles and tendons")
    scene.collection.children.link(group)
    group.hide_render = True
    group.hide_viewport = True
    palette = material("Fascicles", "ad3a30"), material("Tendon", "f2daab")
    fields = defaultdict(lambda: np.zeros(len(p)))
    for path in paths():
        channel = path[1]
        relief = muscle(group, rig, palette, path, p)
        fields[channel] = np.maximum(fields[channel], relief)
    normals = np.array([tuple(v.normal) for v in stone.data.vertices])
    for channel, strength in fields.items():
        corrective(stone, rig, channel + " relief", strength[:, None] * normals, channel)
    expression(stone, rig, p, weights)
