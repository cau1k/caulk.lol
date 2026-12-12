"""Rigsters' CC BY 4.0 photogrammetry. See README for provenance and changes."""

from math import cos, pi, sin, tau

import bpy
from mathutils import Matrix
from studio import V, connect, key, linear, obj, orb, surface, wire


def smooth(x):
    v = min(1, max(0, x))
    return v * v * (3 - 2 * v)


def senator(path, marble, wine, gold, amber):
    bpy.ops.import_scene.gltf(filepath=str(path))
    ob = next(o for o in bpy.context.selected_objects if o.type == "MESH")
    ob.name = "Senator • Rigsters, after Rodin"
    ob.data.transform(Matrix.Rotation(1.84, 4, "Z") @ ob.matrix_world)
    ob.parent = None
    ob.matrix_world = Matrix.Identity(4)
    # Preserve the scan's tangent-space details under a fresh stone finish.
    normal = ob.data.materials[0].node_tree.nodes["Image Texture.002"].image
    n = marble.node_tree.nodes
    tex = n.new("ShaderNodeTexImage")
    tex.image = normal
    norm = n.new("ShaderNodeNormalMap")
    norm.inputs["Strength"].default_value = 1.14
    patina = n.new("ShaderNodeTexImage")
    patina.image = ob.data.materials[0].node_tree.nodes["Image Texture"].image
    ramp = n.new("ShaderNodeValToRGB")
    palette = ramp.color_ramp.elements
    palette[0].color = (*linear("525b68"), 1)
    palette[1].position = 0.56
    palette[1].color = (*linear("f4dfb4"), 1)
    for pos, color in [(0.058, "798185"), (0.145, "8a8d8e"), (0.245, "ab9d88"), (0.33, "c3ad90")]:
        palette.new(pos).color = (*linear(color), 1)
    marble.node_tree.links.new(patina.outputs[0], ramp.inputs[0])
    marble.node_tree.links.new(ramp.outputs[0], n["Principled BSDF"].inputs["Base Color"])
    marble.node_tree.links.new(tex.outputs[0], norm.inputs["Color"])
    marble.node_tree.links.new(norm.outputs[0], n["Principled BSDF"].inputs["Normal"])
    ob.data.materials.clear()
    ob.data.materials.append(marble)
    root = obj("Contemplation", None, (-0.235, 0.02, 0))
    ob.parent = root
    ob.shape_key_add(name="Stone")
    # The chin and supporting hand meet in the scan. Keep the contact fixed,
    # letting the skull turn about it, with a much smaller response in the shoulder.
    pivot = V((0.54, -0.62, 1.405))
    neck = obj("Nape", None, pivot, root)
    crown = obj("Corona triumphalis", None, V((0.563, -0.614, 1.659)) - pivot, neck)
    crown.rotation_euler = (0.15, 0.42, -0.13)
    laurel(crown, gold, amber)
    poses = [
        ("West", (-0.018, -0.126, -0.39), -0.016),
        ("East", (0.032, 0.06, 0.299), 0.013),
        ("Listen", (-0.17, -0.208, -0.15), -0.004),
    ]
    # Pose 21 is neutral. The final strip is a separate inclination toward the sky.
    for name, turn, lean in poses:
        pose = ob.shape_key_add(name=name, from_mix=False)
        r = (
            Matrix.Rotation(turn[2], 3, "Z")
            @ Matrix.Rotation(turn[1], 3, "Y")
            @ Matrix.Rotation(turn[0], 3, "X")
        )
        for v in pose.data:
            p = v.co.copy()
            f = (
                smooth((p.x - 0.238) / 0.16)
                * smooth((p.z - 1.392) / 0.118)
                * smooth((-0.24 - p.y) / 0.2)
            )
            v.co = p.lerp(pivot + r @ (p - pivot), f)
            shoulder = smooth((p.z - 1.22) / 0.28) * (1 - f) * smooth((0.49 - p.x) / 0.19)
            v.co.x += lean * shoulder
            v.co.y -= 0.013 * shoulder
        for frame in range(1, 61):
            if name == "Listen":
                amount = max(0, (frame - 41) / 19)
            elif name == "East":
                amount = (frame - 21) / 20 if 21 < frame <= 41 else 0
            else:
                amount = max(0, (21 - frame) / 20)
            key(pose, "value", frame, amount)
            if amount or frame == 21:
                key(neck, "rotation_euler", frame, tuple(amount * x for x in turn))
    # The room loop uses neutral geometry for shadows. Actor renders re-enable the keys.
    for shape in list(ob.data.shape_keys.key_blocks)[1:]:
        shape.mute = True
    neck.animation_data.action_influence = 0
    neck.rotation_euler = (0, 0, 0)
    mantle(root, wine, gold)
    return root


def laurel(parent, gold, amber):
    # Two branches, paired leaves with a raised central vein.
    for side in (-1, 1):

        def stem(t, side=side):
            a = pi * (1 - 0.94 * t)
            return V((0.185 * cos(a), side * 0.181 * sin(a), -0.024 + 0.039 * t))

        wire("Diadem", [stem(i / 40) for i in range(41)], 0.005, gold, parent)
        for i in range(11):
            t = i / 11
            base = stem(t)
            direction = (stem(t + 0.04) - base).normalized()
            normal = V((base.x, base.y, 0)).normalized()
            for up in (-1, 1):
                tip = (
                    direction * (0.094 - 0.026 * t)
                    + V((0, 0, 0.043 * up + 0.022))
                    + normal * 0.018
                )
                span = (normal.cross(tip)).normalized()
                points = []
                for j in range(11):
                    u = j / 10
                    wave = sin(u * pi)
                    for v in [-1, 0, 1]:
                        points.append(
                            base
                            + tip * u
                            + span * wave * v * 0.019
                            + normal * (0.009 - 0.004 * abs(v)) * wave
                        )
                surface(
                    "Laurel leaf",
                    points,
                    connect(3, 11, False),
                    gold if i % 3 else amber,
                    parent,
                    smooth=True,
                )
                wire("Midrib", points[1::3], 0.0012, amber, parent)
            if i % 2 == 0:
                orb("Berry", base + normal * 0.011, (0.009,) * 3, amber, parent, 6)


def fall(data, t):
    # Catmull–Rom interpolation along the dressmaker's guide strips.
    n = len(data) - 1
    i = min(int(t * n), n - 1)
    f = t * n - i
    a, b, c, d = (V(data[max(0, min(n, i + k))]) for k in [-1, 0, 1, 2])
    return (
        b
        + (c - a) * (0.5 * f)
        + (a * 2 - b * 5 + c * 4 - d) * (0.5 * f * f)
        + (b * 3 - a - c * 3 + d) * (0.5 * f**3)
    )


def mantle(root, wine, gold):
    # Each row follows the surface from the back toward the visible hem.
    strips = [
        [
            (-0.11, 0.12, 1.39),
            (0.02, -0.09, 1.57),
            (0.19, -0.21, 1.66),
            (0.27, -0.35, 1.68),
            (0.22, -0.55, 1.61),
        ],
        [
            (-0.25, 0.11, 1.27),
            (-0.16, -0.15, 1.45),
            (-0.07, -0.42, 1.53),
            (0.05, -0.62, 1.57),
            (0.115, -0.71, 1.54),
        ],
        [
            (-0.35, 0.1, 1.06),
            (-0.26, -0.16, 1.27),
            (-0.21, -0.38, 1.35),
            (-0.1, -0.55, 1.39),
            (0.024, -0.695, 1.42),
        ],
        [
            (-0.415, 0.14, 0.9),
            (-0.33, -0.23, 1.08),
            (-0.25, -0.365, 1.15),
            (-0.12, -0.52, 1.19),
            (0.095, -0.533, 1.21),
        ],
        [
            (-0.46, 0.06, 0.61),
            (-0.384, -0.29, 0.88),
            (-0.27, -0.46, 0.96),
            (-0.104, -0.575, 1.013),
            (0.203, -0.51, 1.066),
        ],
        [
            (-0.48, 0.08, 0.46),
            (-0.4, -0.36, 0.75),
            (-0.25, -0.54, 0.862),
            (-0.116, -0.629, 0.877),
            (0.084, -0.76, 0.926),
        ],
        [
            (-0.54, 0.025, 0.29),
            (-0.443, -0.365, 0.525),
            (-0.3, -0.551, 0.655),
            (-0.207, -0.652, 0.766),
            (-0.065, -0.78, 0.814),
        ],
        [
            (-0.585, -0.1, 0.12),
            (-0.479, -0.47, 0.305),
            (-0.304, -0.571, 0.395),
            (-0.22, -0.694, 0.529),
            (-0.097, -0.805, 0.603),
        ],
        [
            (-0.662, -0.17, 0.02),
            (-0.55, -0.56, 0.095),
            (-0.336, -0.72, 0.229),
            (-0.22, -0.795, 0.342),
            (-0.077, -0.846, 0.39),
        ],
        [
            (-0.68, -0.29, 0.01),
            (-0.58, -0.62, 0.01),
            (-0.33, -0.8, 0.01),
            (-0.167, -0.877, 0.025),
            (-0.037, -0.85, 0.013),
        ],
    ]
    nx, ny = 88, 120
    p = []
    for j in range(ny):
        t = j / (ny - 1)
        row = [fall(col, t) for col in zip(*strips)]
        for i in range(nx):
            u = i / (nx - 1)
            q = fall(row, u)
            a = 6.2 * tau * u + 0.8 * sin(8 * t + 3 * u) + 0.7 * sin(t * 10)
            depth = 0.036 + 0.026 * cos(a) + 0.009 * cos(2 * a + 1.2) + 0.017 * sin(a * 0.6)
            p.append(q + V((-cos(1.54 * u), -sin(1.54 * u), 0.38)) * depth)
    cloth = surface("Paludamentum", p, connect(nx, ny, False), wine, root, smooth=True)
    cloth.modifiers.new("Turned hem", "SOLIDIFY").thickness = 0.006
    for i, size in [(nx - 1, 0.005), (nx - 4, 0.002), (nx - 6, 0.002)]:
        wire("Gold thread", [v + V((0, -0.003, 0.001)) for v in p[i::nx]], size, gold, root)
    # Inlaid Greek key border follows each fold instead of crossing through it.
    for offset in [9, 11]:
        wire(
            "Meander edge",
            [v + V((0, -0.006, 0.004)) for v in p[nx - offset :: nx]],
            0.0016,
            gold,
            root,
        )
    for j in range(0, ny - 6, 5):
        path = [(0, 4), (4, 4), (4, 8), (1, 8), (1, 6), (3, 6)]
        wire(
            "Meander",
            [p[(j + b) * nx + nx - a] + V((0.004, -0.005, 0.003)) for b, a in path],
            0.002,
            gold,
            root,
        )
    center = V((0.062, -0.68, 1.539))
    for r, y, mat in [(0.064, 0, gold), (0.055, -0.012, wine), (0.039, -0.023, gold)]:
        orb("Fibula", center + V((0, y, 0)), (r, 0.023, r), mat, root)
    for i in range(12):
        a = i * tau / 12
        orb(
            "Filigree",
            center + V((0.048 * cos(a), -0.034, 0.048 * sin(a))),
            (0.005,) * 3,
            gold,
            root,
            6,
        )
