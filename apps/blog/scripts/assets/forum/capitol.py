"""The architecture, the moving armillary and the fire bowls."""

from math import cos, pi, sin, tau
from random import Random

from studio import (
    box,
    hoop,
    key,
    lathe,
    light,
    linear,
    material,
    obj,
    orb,
    surface,
    wire,
)

rand = Random(59)


def column(x, y, base, r, stone, gold):
    ob = obj("Fluted capital", None, (x, y, base))
    box("Stylobate", (0, 0, 0.10), (0.68, 0.68, 0.2), stone, ob, 0.015)
    lathe(
        "Torus",
        (0, 0, 0.2),
        [
            (0, 0.322),
            (0.036, 0.322),
            (0.071, 0.27),
            (0.09, 0.302),
            (0.14, 0.304),
            (0.16, 0.255),
            (0.18, 0.255),
        ],
        stone,
        ob,
    )
    lathe(
        "Shaft",
        (0, 0, 0.373),
        [(0, 0.235), (0.12, 0.226), (2.50, 0.20), (2.65, 0.21)],
        stone,
        ob,
        160,
        0.042,
    )
    for z, radius in [
        (0.24, 0.324),
        (0.34, 0.289),
        (0.418, 0.245),
        (0.444, 0.246),
        (2.913, 0.221),
        (3.0, 0.231),
    ]:
        lathe("Gilding", (0, 0, z), [(0, radius), (0.015, radius)], gold, ob)
    lathe(
        "Echinus",
        (0, 0, 3),
        [(0, 0.209), (0.031, 0.238), (0.06, 0.236), (0.089, 0.279), (0.12, 0.29), (0.2, 0.329)],
        stone,
        ob,
    )
    for z, w in [(3.24, 0.72), (3.345, 0.82)]:
        box("Abacus", (0, 0, z), (w, w, 0.106), stone, ob, 0.012)
    ob.scale = (r, r, r)


def arch(parent, x, z, r, height, thick, depth, mat):
    p = []
    for y in (0, depth):
        for i in range(26):
            a = pi * i / 25
            p += [(x + r * cos(a), y, z + r * sin(a)), (x + r * cos(a), y, z + height)]
    f = []
    for i in range(0, 50, 2):
        f.extend(
            [
                (i, i + 1, i + 3, i + 2),
                (i + 54, i + 55, i + 53, i + 52),
                (i, i + 2, i + 54, i + 52),
            ]
        )
    surface("Archivolt", p, f, mat, parent)
    for side in (-1, 1):
        box(
            "Pier",
            (x + side * (r + thick * 0.5), depth * 0.5, z - 0.03),
            (thick, depth, 2 * height),
            mat,
            parent,
        )


def forum(stone, gold, distant, windows):
    # A crescent of lamp-lit arches behind each colonnade.
    for s in (-1, 1):
        for i in range(4):
            column(s * (1.786 + i * 0.362), -0.79 + 1.55 * i, -0.35 + i * 0.03, 0.796, stone, gold)
        for j in range(5):
            x = s * (1.48 + j * 1.29)
            district = obj("Porticus", None, (x, 6 + j * 0.05, -0.45 + rand.uniform(-0.23, 0.22)))
            district.rotation_euler.z = s * 0.07
            for row in range(3):
                h = row * 0.83
                for k in range(3):
                    dx = (k - 1) * 0.43
                    arch(district, dx, h + 0.38, 0.155, 0.38, 0.06, 0.2, distant)
                    if rand.random() < 0.92:
                        box(
                            "Oil light",
                            (dx, 0.16, h + 0.19),
                            (0.021, 0.015, 0.04),
                            windows,
                            district,
                        )
                box("Cornice", (0, 0.07, h + 0.786), (1.32, 0.37, 0.09), distant, district)
                box("Fillet", (0, -0.094, h + 0.75), (1.32, 0.05, 0.03), gold, district)
        # Slender cypresses frame the distant skyline.
        for j in range(9):
            x = s * rand.uniform(1.6, 4.15)
            h = rand.uniform(0.88, 1.3)
            y = rand.uniform(3.6, 5.1)
            for k in range(6):
                orb(
                    "Cypress",
                    (x + rand.uniform(-0.062, 0.062), y, 0.33 + h * (0.39 + 0.035 * k)),
                    (0.047, 0.045, h * rand.uniform(0.29, 0.50)),
                    distant,
                    n=7,
                )
    box("Parapet", (0, 1.87, 0.285), (11, 0.42, 0.49), stone, edge=0.016)
    box("Ledge", (0, 1.87, 0.563), (11, 0.53, 0.077), stone, edge=0.012)
    box("Gilt edge", (0, 1.61, 0.526), (11, 0.03, 0.016), gold)
    box("Podium", (0, 0, -0.1), (11, 8, 0.2), stone)
    for z, w, d in [(0.01, 1.49, 0.17), (0.165, 1.31, 0.055), (0.215, 1.39, 0.057)]:
        box("Dais", (0, 0, z), (w, 1.09, d), stone, edge=0.019)


def armillary(end, gold, etching, blue):
    center = obj("Orbis", None, (0.042, 0.68, 1.221))
    center.scale = (1.115, 1.115, 1.115)
    for i, (radius, r) in enumerate(
        [
            (0.69, 0.006),
            (0.731, 0.003),
            (0.754, 0.008),
            (0.828, 0.003),
            (0.842, 0.006),
            (0.864, 0.002),
        ]
    ):
        hoop("Ecliptic", radius, r, etching if i in (0, 3, 5) else gold, center)
    dial = obj("Sidereal time", None, (0, 0, 0), center)
    for i in range(144):
        a = tau * i / 144
        r = 0.799 if i % 6 else 0.79
        mark = box(
            "Incision",
            (r * sin(a), 0, r * cos(a)),
            (0.009 if i % 3 else 0.013, 0.013, 0.029 if i % 6 else 0.055),
            gold if i % 6 else etching,
            dial,
        )
        mark.rotation_euler.y = a
    for i in range(12):
        a = i * tau / 12
        moon = obj("House", None, (0.754 * sin(a), -0.018, 0.754 * cos(a)), dial)
        moon.rotation_euler.y = a
        for h, mat in [(0.09, gold), (0.074, blue), (0.043, etching)]:
            tip = box("Lozenge", (0, -0.031 + h * 0.34, 0), (h * 0.51, 0.008, h * 0.51), mat, moon)
            tip.rotation_euler.y = pi / 4
    # Rotating the twelve identical divisions by one house gives a closed loop.
    for i in range(9):
        key(dial, "rotation_euler", 1 + int(end * i / 8), (0, tau * i / 96, 0))
    for sign in [-1, 1]:
        path = obj("Tropic", None, (0, 0, 0), center)
        hoop("Great circle", 0.766, 0.0023, etching, path)
        for i in range(17):
            a = i * tau / 16
            key(
                path,
                "rotation_euler",
                1 + int(end * i / 16),
                (0.41 * sin(a), 0, sign * 0.74 + 0.30 * cos(a)),
            )


def fire_bowl(at, end, metal, gold, heart, lightning, scale):
    base = obj("Votive", None, at)
    base.scale = (scale,) * 3
    if at[2] > 0.13:
        box(
            "Foot",
            (0, 0, -at[2] / scale / 2),
            (0.56, 0.56, at[2] / scale + 0.005),
            metal,
            base,
            0.025,
        )
        box("Plinth", (0, 0, -0.036), (0.59, 0.59, 0.071), gold, base, 0.01)
    else:
        lathe("Foot", (0, 0, 0), [(-0.15, 0.2), (0, 0.2)], metal, base)

    lathe(
        "Incense burner",
        (0, 0, 0),
        [
            (0, 0.18),
            (0.08, 0.21),
            (0.115, 0.19),
            (0.15, 0.122),
            (0.31, 0.082),
            (0.37, 0.115),
            (0.421, 0.192),
            (0.465, 0.239),
            (0.51, 0.26),
            (0.526, 0.246),
            (0.49, 0.216),
        ],
        metal,
        base,
    )
    for z, r in [
        (0, 0.19),
        (0.08, 0.22),
        (0.15, 0.14),
        (0.375, 0.128),
        (0.467, 0.25),
        (0.498, 0.268),
    ]:
        lathe("Burnished edge", (0, 0, z), [(0, r), (0.014, r)], gold, base)
    orb("Charcoal", (0, 0, 0.51), (0.22, 0.22, 0.035), heart, base)
    for i in range(22):
        a = tau * i / 22
        orb("Rivet", (0.253 * sin(a), 0.253 * cos(a), 0.49), (0.009,) * 3, gold, base, 4)
    for i in range(3):
        # Flame planes turn through one another, above three separate beds of coals.
        w = 0.265
        h = 0.409 - i * 0.057
        t = surface(
            "Flame",
            [(-w, 0, 0), (w, 0, 0), (w, 0, h), (-w, 0, h)],
            [(0, 1, 2, 3)],
            lightning,
            base,
            (0, 0.032 * (i - 1), 0.53),
        )
        t.visible_shadow = False
        t.visible_diffuse = False
        for j in range(33):
            u = tau * j / 32
            frame = 1 + round(end * j / 32)
            key(
                t,
                "rotation_euler",
                frame,
                (
                    0.05 * sin(6 * u + i),
                    0.18 * sin(u * 4 + i + at[0]),
                    0.22 * cos(u * 7) + i * 2.1 + at[0],
                ),
            )
            key(t, "scale", frame, (1, 1, 1 + 0.19 * sin(7 * u + i + at[0])))
    lamp = light("Embers", (0, 0, 0.72), "ff872c", 19, 0.19, parent=base)
    for j in range(33):
        u = tau * j / 32
        key(
            lamp.data,
            "energy",
            1 + round(end * j / 32),
            scale * scale * (21 + 6 * sin(7 * u + at[0]) + 2 * cos(u * 13)),
        )
    for j in range(27):
        x, y = rand.uniform(-0.19, 0.19), rand.uniform(-0.11, 0.11)
        ash = orb("Ember", (x, y, 0.51), (0.003, 0.003, 0.006), heart, base, 4)
        for k in range(33):
            u = ((j % 16 + k) % 16) / 16
            size = 0.0049 * sin(pi * u)
            frame = 1 + round(k * end / 32)
            key(
                ash,
                "location",
                frame,
                (x + 0.029 * sin(7 * u + j) + u * u * 0.09, y, 0.545 + 0.82 * u),
            )
            key(ash, "scale", frame, (size, size, size * 2))


def lunar(mat):
    # Three scales of basins break up the lit surface of the little moon.
    n = mat.node_tree.nodes
    l = mat.node_tree.links
    noise = n.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 5
    noise.inputs["Detail"].default_value = 6
    noise.inputs["Roughness"].default_value = 0.68
    ramp = n.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (*linear("23417a"), 1)
    ramp.color_ramp.elements[0].position = 0.38
    ramp.color_ramp.elements[1].position = 0.59
    l.new(noise.outputs[0], ramp.inputs[0])
    l.new(ramp.outputs[0], n["Principled BSDF"].inputs["Emission Color"])


def torch_material(end):
    # A transparent sheet of emissive turbulence passes through the modeled
    # cinders. Animating the fourth dimension leaves the bark of the bowl still.
    mat = material("Amber flame", "ff9413")
    nodes = mat.node_tree.nodes
    link = mat.node_tree.links.new
    coord = nodes.new("ShaderNodeTexCoord")
    split = nodes.new("ShaderNodeSeparateXYZ")
    link(coord.outputs[0], split.inputs[0])

    def math(op, a, b):
        node = nodes.new("ShaderNodeMath")
        node.operation = op
        link(a, node.inputs[0])
        if isinstance(b, float):
            node.inputs[1].default_value = b
        else:
            link(b, node.inputs[1])
        return node.outputs[0]

    offset = math("SUBTRACT", split.outputs[0], 0.5)
    edge = math("MULTIPLY", math("MULTIPLY", offset, offset), 2.6)
    z = math("MULTIPLY", split.outputs[2], 0.66)
    shape = math("ADD", edge, z)
    stretch = nodes.new("ShaderNodeVectorMath")
    stretch.operation = "MULTIPLY"
    stretch.inputs[1].default_value = (1.55, 1, 0.76)
    link(coord.outputs[0], stretch.inputs[0])
    noise = nodes.new("ShaderNodeTexNoise")
    noise.noise_dimensions = "4D"
    noise.inputs["Scale"].default_value = 3.9
    noise.inputs["Detail"].default_value = 4
    noise.inputs["Roughness"].default_value = 0.59
    for i in range(17):
        key(noise.inputs["W"], "default_value", 1 + round(end * i / 16), 2.65 * sin(i * tau / 8))
    link(stretch.outputs[0], noise.inputs["Vector"])
    d = math("SUBTRACT", noise.outputs[0], shape)
    ramp = nodes.new("ShaderNodeValToRGB")
    e = ramp.color_ramp.elements
    e[0].position = 0.018
    e[1].position = 0.48
    for pos, c in [(0.057, "671300"), (0.11, "ed4310"), (0.26, "ff8c10"), (0.39, "ffdf67")]:
        e.new(pos).color = (*linear(c), 1)
    link(d, ramp.inputs[0])
    fire = nodes.new("ShaderNodeEmission")
    fire.inputs[1].default_value = 5.3
    link(ramp.outputs[0], fire.inputs[0])
    add = nodes.new("ShaderNodeAddShader")
    link(fire.outputs[0], add.inputs[0])
    link(nodes.new("ShaderNodeBsdfTransparent").outputs[0], add.inputs[1])
    link(add.outputs[0], nodes["Material Output"].inputs[0])
    return mat


def pendant(sign, end, gold, gem):
    # A hanging votive lamp doubles as the instrument change control.
    pin = obj("Lamp hinge", None, (1.40 * sign, -0.37, 2.5))
    for k in range(17):
        a = tau * k / 16
        key(
            pin,
            "rotation_euler",
            1 + round(k * end / 16),
            (0.019 * sin(a), sign * 0.041 * cos(a * 2), a),
        )
    wire("Chain", [(0, 0, 0), (0, 0, -0.97)], 0.004, gold, pin)
    for i in range(31):
        orb("Link", (0, 0, -0.031 * i), (0.009, 0.009, 0.013), gold, pin, 4)
    lathe(
        "Lamp",
        (0, 0, -1.1),
        [(0, 0.001), (0.086, 0.058), (0.161, 0.036), (0.197, 0.01)],
        gem,
        pin,
        7,
    )
    for i in range(7):
        a = i * tau / 7
        wire(
            "Grille",
            [
                (r * cos(a), r * sin(a), -1.1 + z)
                for z, r in [(0, 0.005), (0.086, 0.061), (0.161, 0.039), (0.197, 0.011)]
            ],
            0.005,
            gold,
            pin,
        )
    for z, r in [(0, 0.016), (0.086, 0.070), (0.151, 0.052), (0.168, 0.04), (0.201, 0.015)]:
        lathe("Collar", (0, 0, -1.1 + z), [(0, r), (0.011, r)], gold, pin)
    orb("Drop", (0, 0, -1.127), (0.013, 0.013, 0.026), gold, pin)
    light("Lamp", (0, -0.075, -1.02), "42dfff", 2, 0.074, parent=pin)
