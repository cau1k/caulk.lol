"""Articulate the fused bronze scan in the model's local metre coordinates."""

from math import cos, sin, tau

import bmesh
import bpy
from mathutils import Matrix
from muscles import model
from skeleton import skeleton
from skin import bind_skin
from studio import V, connect, material, surface
from thinker import smooth


def release(stone):
    # The backs of two knuckles and the underside of the jaw are a single
    # surface on the casting. Bisect only the contact island, cap both loops
    # and slightly round their edges so light can pass under a raised chin.
    mesh = bmesh.new()
    mesh.from_mesh(stone.data)
    bmesh.ops.remove_doubles(mesh, verts=list(mesh.verts), dist=0.00001)
    region = [
        f
        for f in mesh.faces
        if all(v.co.x > 0.382 and v.co.y < -0.462 and 1.34 < v.co.z < 1.49 for v in f.verts)
    ]
    edges = {e for f in region for e in f.edges}
    cut = bmesh.ops.bisect_plane(
        mesh, geom=region + list(edges), plane_co=(0, 0, 1.414), plane_no=(0, 0, 1)
    )
    seam = [e for e in cut["geom_cut"] if isinstance(e, bmesh.types.BMEdge)]
    bmesh.ops.split_edges(mesh, edges=seam)
    borders = [
        e
        for e in mesh.edges
        if e.is_boundary and all(abs(v.co.z - 1.414) < 0.0001 for v in e.verts)
    ]
    caps = bmesh.ops.holes_fill(mesh, edges=borders)["faces"]
    assert len(caps) == 2, (len(caps), len(seam), len(borders))
    stone.data.materials.append(material("Undercut", "756957", 0.35))
    mesh.normal_update()
    for cap in caps:
        direction = cap.normal.z
        cap.material_index = 1
        for amount in [0.48, 0.56]:
            center = cap.calc_center_median()
            edge = bmesh.ops.inset_individual(mesh, faces=[cap], thickness=0, depth=0)
            for side in edge["faces"]:
                side.material_index = 1
                side.smooth = True
            for v in cap.verts:
                v.co = v.co.lerp(center, amount)
                v.co.z += -0.006 if direction < 0 else 0.003
        bmesh.ops.triangulate(mesh, faces=[cap])
    # Flood from the capped knuckles up to the wrist. Spatial masks alone
    # would grab the far cheek or pin the fingertips to the deltoid.
    found = set()
    front = [min(mesh.verts, key=lambda v: (v.co - V((0.527, -0.683, 1.373))).length_squared)]
    while front:
        v = front.pop()
        if v in found:
            continue
        if v.co.z < 1.195:
            continue
        found.add(v)
        front.extend(e.other_vert(v) for e in v.link_edges)
    mesh.verts.index_update()
    palm = {v.index for v in found}
    assert max(v.co.z for v in found) < 1.425
    mesh.to_mesh(stone.data)
    mesh.free()
    stone.data.update()
    return palm


def dress(root, rig):
    # Convert the bevelled embroidery to mesh so the thread can use the
    # exact same bone weights and wind deformations as the underlying wool.
    bpy.ops.object.select_all(action="DESELECT")
    for ob in root.children:
        if ob.type == "CURVE":
            ob.select_set(True)
            bpy.context.view_layer.objects.active = ob
    bpy.ops.object.convert(target="MESH")
    for ob in root.children:
        if ob.type != "MESH" or ob.name.startswith("Senator"):
            continue
        pinned = ob.name.startswith(("Fibula", "Filigree"))
        chest = ob.vertex_groups.new(name="Ribs")
        seat = ob.vertex_groups.new(name="Seat")
        # Taper the pull out above the freely hanging and wind-driven hem.
        for v in ob.data.vertices:
            pull = 1 if pinned else smooth((v.co.z - 1.125) / 0.42)
            chest.add([v.index], pull, "REPLACE")
            seat.add([v.index], 1 - pull, "REPLACE")
        mod = ob.modifiers.new("Mantle on the shoulders", "ARMATURE")
        mod.object = rig
        mod.use_deform_preserve_volume = True


def bind(root, stone):
    palm = release(stone)
    rig = skeleton(root)
    # Remove the old moustache surface behind the new oral cavity.
    for v in stone.data.vertices:
        d = v.co - V((0.564, -0.651, 1.407))
        if v.index not in palm and d.length < 0.069:
            v.co -= V((0.61, -0.49, -0.63)) * (0.019 * smooth((0.069 - d.length) / 0.042))
    points, weights = bind_skin(stone, palm)
    mod = stone.modifiers.new("Articulation", "ARMATURE")
    mod.object = rig
    mod.use_deform_preserve_volume = True
    bpy.context.view_layer.update()
    wreath = bpy.data.objects["Corona triumphalis"]
    wreath.parent = rig
    wreath.parent_type = "BONE"
    wreath.parent_bone = "Skull"
    b = rig.data.bones["Skull"]
    wreath.matrix_parent_inverse = (
        b.matrix_local @ Matrix.Translation((0, b.length, 0))
    ).inverted()
    dress(root, rig)
    # The mantle pass binds all remaining meshes, so add the fibre guides afterwards.
    model(stone, rig, points, weights)
    mouth(rig)
    return rig


def mouth(rig):
    # Rodin modelled the lower lip into the knuckles. Rebuild the missing
    # section as a continuous stack of elliptical profiles. The rear wall
    # between the lips stretches, opening a dark recess as the jaw rotates.
    center = V((0.559, -0.643, 1.399))
    side = V((0.57, 0.81, -0.128)).normalized()
    up = V((0.6, -0.32, 0.74)).normalized()
    front = up.cross(side).normalized() * -1
    up = front.cross(side).normalized()
    profiles = [
        # height, half width, forward reach, jaw weight
        (0.034, 0.048, -0.034, 0),
        (0.022, 0.046, -0.018, 0),
        (0.016, 0.045, -0.008, 0),
        (0.01, 0.042, -0.002, 0),
        (0.007, 0.043, 0.004, 0),
        (0.004, 0.043, 0.004, 0),
        (0.003, 0.041, 0.001, 0),
        (0.002, 0.041, 0.002, 0.88),
        (0, 0.042, 0.005, 1),
        (-0.007, 0.043, 0.007, 1),
        (-0.014, 0.05, 0.003, 1),
        (-0.020, 0.053, 0.002, 1),
        (-0.030, 0.056, 0.004, 1),
        (-0.046, 0.052, 0.001, 1),
        (-0.058, 0.041, -0.006, 1),
        (-0.065, 0.025, -0.024, 1),
        (-0.064, 0.004, -0.041, 1),
    ]
    points = []
    weights = []
    n = 64
    for h, w, reach, jaw in profiles:
        for i in range(n):
            a = -tau * i / n
            u = sin(a)
            edge = 1 - cos(a)
            dz = -0.011 * u**2 + 0.002 * abs(sin(4 * u))
            points.append(
                center
                + side * (w * u)
                + up * (h * 0.86 + dz)
                + front
                * (reach - 0.063 * edge + 0.0027 * cos(14 * a + 30 * h) * smooth(-h / 0.03))
            )
            weights.append(jaw * (1 - 0.88 * u * u) if abs(h) < 0.015 else jaw)
    part = surface(
        "Labrum",
        points,
        connect(n, len(profiles)),
        material("Carved jaw", "777c81", 0.39, 0.48, tooth=12),
        rig.parent,
        smooth=True,
    )
    clay = part.data.materials[0]
    nodes, links = clay.node_tree.nodes, clay.node_tree.links
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (0.036, 0.039, 0.054, 1)
    ramp.color_ramp.elements[0].position = 0.30
    ramp.color_ramp.elements[1].color = (0.282, 0.266, 0.223, 1)
    ramp.color_ramp.elements[1].position = 0.70
    links.new(nodes["Noise Texture"].outputs["Fac"], ramp.inputs[0])
    links.new(ramp.outputs[0], nodes["Principled BSDF"].inputs["Base Color"])
    nodes["Bump"].inputs["Distance"].default_value = 0.004
    part.data.materials.append(material("Recess", "23172a", 0, 0.8))
    for p in part.data.polygons:
        if p.index // n in (5, 6, 7):
            p.material_index = 1
    for name in ["Skull", "Mandible"]:
        group = part.vertex_groups.new(name=name)
        for i, w in enumerate(weights):
            group.add([i], w if name == "Mandible" else 1 - w, "REPLACE")
    part.modifiers.new("Diction", "ARMATURE").object = rig
