"""Articulate the fused bronze scan in the model's local metre coordinates."""

import bmesh
import bpy
from mathutils import Euler, Matrix
from studio import V, key, material, obj, scene, connect, surface
from math import cos, sin, tau
from thinker import smooth

spine = V((0.15, -0.365, 1.20))
shoulder = V((0.19, -0.55, 1.445))
elbow = V((0.438, -0.47, 0.984))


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


def skeleton(root):
    data = bpy.data.armatures.new("Philosopher")
    rig = obj("Orator", data, (0, 0, 0), root)
    rig.show_in_front = True
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")

    def bone(name, start, end, parent=None):
        b = data.edit_bones.new(name)
        b.head, b.tail, b.parent = start, end, parent
        return b

    seat = bone("Seat", (0, 0, 0.48), spine)
    chest = bone("Thorax", spine, (0.282, -0.413, 1.521), seat)
    throat = bone("Cervical", chest.tail, (0.515, -0.605, 1.57), chest)
    head = bone("Skull", throat.tail, (0.547, -0.603, 1.757), throat)
    bone("Mandible", (0.48, -0.59, 1.502), (0.54, -0.623, 1.41), head)
    # Start both sides of the supporting arm at the contact with the knee.
    bone("Humerus", elbow, shoulder, seat)
    forearm = bone("Radius", elbow, (0.59, -0.595, 1.304), seat)
    bone("Wrist", forearm.tail, (0.416, -0.599, 1.359), forearm)
    bone("Fingers", (0.62, -0.631, 0.912), (0.558, -0.734, 0.725), seat)
    bpy.ops.object.mode_set(mode="OBJECT")
    return rig


def weights(p, palm):
    # Interleave masks only at joints. In profile the far arm, the temple
    # and the raised fist overlap, but the arm sits behind them on Y.
    head = (
        smooth((p.x - 0.268) / 0.166)
        * smooth((-0.295 - p.y - 0.08 * smooth((1.532 - p.z) / 0.13)) / 0.155)
        * smooth((p.z - 1.347) / 0.063)
    )
    if palm:
        head = 0
    jaw = smooth((1.432 - p.z) / 0.036) * smooth((p.x - 0.423) / 0.068)
    skull = smooth((p.x - 0.333) / 0.109) * smooth((-0.319 - p.y) / 0.195)
    arm = (
        (
            smooth((p.z - 1.045) / 0.195)
            * smooth((p.x - 0.406) / 0.144)
            * smooth((-0.36 - p.y) / 0.17)
        )
        if p.z < 1.195 or palm
        else 0
    )
    hand = smooth((p.z - 1.238) / 0.064) if palm else 0
    fingers = (
        smooth((p.x - 0.46) / 0.064)
        * smooth((-0.51 - p.y) / 0.122)
        * smooth((0.94 - p.z) / 0.125)
        * smooth((p.z - 0.61) / 0.081)
    )
    row = {
        "Cervical": head * (1 - skull),
        "Skull": head * skull * (1 - jaw),
        "Mandible": head * skull * jaw,
        "Radius": arm * (1 - hand),
        "Wrist": hand,
        "Fingers": fingers,
    }
    # The upper arm runs diagonally in front of the chest. Let its lower
    # end pivot on the knee and blend into the shoulder at the deltoid.
    available = max(0, 1 - sum(row.values()))
    biceps = (
        smooth((-p.y - 0.425) / 0.15)
        * smooth((p.x - 0.096) / 0.105)
        * smooth((0.52 - p.x) / 0.116)
        * smooth((1.49 - p.z) / 0.154)
    )
    row["Humerus"] = available * biceps * smooth((p.z - 0.99) / 0.135)
    row["Thorax"] = available * (1 - biceps) * smooth((p.z - 1.105) / 0.31)
    row["Seat"] = max(0, 1 - sum(row.values()))
    return row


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
        chest = ob.vertex_groups.new(name="Thorax")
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
    groups = {b.name: stone.vertex_groups.new(name=b.name) for b in rig.data.bones}
    # Remove the old moustache surface behind the new oral cavity.
    for v in stone.data.vertices:
        d = v.co - V((0.564, -0.651, 1.407))
        if v.index not in palm and d.length < 0.069:
            v.co -= V((0.61, -0.49, -0.63)) * (0.019 * smooth((0.069 - d.length) / 0.042))
        row = weights(v.co, v.index in palm)
        for name, weight in row.items():
            if weight > 0:
                groups[name].add([v.index], weight, "REPLACE")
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
    mouth(rig)
    return rig


def direction(rig, name, f, angles, shift=(0, 0, 0)):
    # Author turns about model axes, then express them in each bone's rest basis.
    b = rig.pose.bones[name]
    base = b.bone.matrix_local.to_quaternion()
    key(
        b, "rotation_quaternion", f, base.inverted() @ Euler(angles, "ZXY").to_quaternion() @ base
    )
    key(b, "location", f, base.inverted() @ V(shift))


def act(rig, f, turn=0, lift=0, sky=0, jaw=0, flex=0):
    # The chin breaks contact first, then the rib cage opens toward the
    # reader and carries the base of the neck. The last few degrees of a
    # nod stay in the neck so a spoken accent doesn't rock the torso.
    travel = smooth((lift - 0.08) / 0.92) - 0.125 * turn
    lean = (-0.068 * travel, -0.062 * travel, -0.215 * travel)
    opening = V((0, -0.009 * travel, 0.019 * travel))
    direction(rig, "Thorax", f, lean, opening)
    # Solve the rotation of the upper arm from its fixed elbow. The small
    # difference in reach is taken up by the soft tissue at the shoulder.
    target = spine + Euler(lean, "ZXY").to_quaternion() @ (shoulder - spine) + opening
    upper = (shoulder - elbow).rotation_difference(target - elbow)
    direction(rig, "Humerus", f, upper.to_euler("ZXY"))
    direction(
        rig,
        "Cervical",
        f,
        (-0.026 * lift, -0.085 * lift, 0.058 * turn - 0.125 * lift),
        (-0.009 * lift, 0, 0.014 * lift),
    )
    direction(
        rig,
        "Skull",
        f,
        (
            -0.441 * lift - 0.31 * sky - 0.12 * abs(turn),
            -0.048 * lift - 0.06 * turn,
            -0.686 * lift + 0.59 * turn + 0.61 * sky,
        ),
        (-0.006 * lift, 0, 0.006 * lift + 0.026 * abs(turn)),
    )
    # Delay the wrist slightly when rising. The fingertips are the last
    # to peel away from the cheek, then the palm opens towards the reader.
    wrist = 0.58 * lift + 0.42 * smooth(lift)
    direction(rig, "Radius", f, (0.195 * wrist, 0.059 * wrist, 0.025 * turn - 0.133 * wrist))
    direction(rig, "Wrist", f, (0.2 * wrist, -0.357 * wrist, -0.298 * wrist + 0.15 * turn))
    direction(
        rig,
        "Mandible",
        f,
        (0.027 * jaw, 0.033 * jaw, 0),
        (-0.006 * jaw, 0.003 * jaw, -0.017 * jaw),
    )
    direction(rig, "Fingers", f, (0.10 * flex, -0.19 * flex, 0.044 * flex))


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
