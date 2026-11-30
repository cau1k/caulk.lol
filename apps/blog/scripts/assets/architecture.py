"""Carve the processional stairs and their roofline in the editable footer scene.

Run build() in Blender with colonnade.blend open. All added detail shares the
scene's packed stone maps. One mesh per assembly keeps the web export compact.
"""

from math import acos, cos, pi, sin, tau

import bpy
from mathutils import Vector


STONE = "Travertine"
EDGE = "Cut edge"
SHADOW = "Recess"
BLOCK = "Rusticated ashlar"


class Masonry:
    def __init__(self, name):
        self.name = name
        self.points = []
        self.faces = []
        self.materials = []
        self.smooth = []

    def loops(self, rings, material, smooth=False, cap=True):
        start = len(self.points)
        size = len(rings[0])
        for ring in rings:
            self.points.extend(ring)
        if cap:
            self.face([start + i for i in reversed(range(size))], material)
        for j in range(len(rings) - 1):
            a = start + size * j
            for i in range(size):
                nxt = (i + 1) % size
                self.face([a + i, a + nxt, a + size + nxt, a + size + i], material, smooth)
        if cap:
            a = start + size * (len(rings) - 1)
            self.face([a + i for i in range(size)], material)

    def face(self, indices, material, smooth=False):
        self.faces.append(indices)
        self.materials.append(material)
        self.smooth.append(smooth)

    def publish(self):
        old = bpy.data.objects.get(self.name)
        if old:
            previous = old.data
            bpy.data.objects.remove(old, do_unlink=True)
            if not previous.users:
                bpy.data.meshes.remove(previous)
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.points, [], self.faces)
        mesh.update()
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        slots = list(dict.fromkeys(self.materials))
        for name in slots:
            mesh.materials.append(bpy.data.materials[name])
        uv = mesh.uv_layers.new(name="Quarried stone")
        for face, material, smooth in zip(mesh.polygons, self.materials, self.smooth):
            face.material_index = slots.index(material)
            face.use_smooth = smooth
            n = face.normal
            for i in face.loop_indices:
                x, y, z = mesh.vertices[mesh.loops[i].vertex_index].co
                if abs(n.z) > 0.62:
                    u, v = x + 0.12 * y, y - 0.12 * x
                elif abs(n.x) > abs(n.y):
                    u, v = y, z
                else:
                    u, v = x, z
                uv.data[i].uv = (u / 3.5, v / 0.92) if material == BLOCK else (u / 1.8, v / 1.38)
        mesh.update()


def lathe(mesh, center, profile, material=STONE, n=40, flutes=0):
    """Each profile ring supplies its height, radius and optional depth of gadrooning."""
    x, y, z = center
    rings = []
    for h, r, depth in profile:
        ring = []
        for j in range(n):
            a = tau * j / n
            # The gadroons twist gently from the foot out to the bowl.
            v = r + depth * cos(flutes * a - 1.8 * h)
            ring.append((x + v * cos(a), y + v * sin(a), z + h))
        rings.append(ring)
    mesh.loops(rings, material, smooth=True)


def box(mesh, x, y, bottom, top, width, depth, material, angle=0):
    rings = []
    for z in (bottom, top):
        ring = []
        for a, b in [(-1, -1), (1, -1), (1, 1), (-1, 1)]:
            dx, dy = a * width / 2, b * depth / 2
            ring.append((x + dx * cos(angle) - dy * sin(angle), y + dx * sin(angle) + dy * cos(angle), z))
        rings.append(ring)
    mesh.loops(rings, material)


def tube(mesh, path, material=EDGE, n=8):
    """Sweep round section along a 3D gesture, with a separate radius at each knot."""
    ring = []
    prev = None
    for i, (point, radius) in enumerate(path):
        tangent = (Vector(path[min(len(path) - 1, i + 1)][0]) - Vector(path[max(0, i - 1)][0])).normalized()
        if prev is None:
            normal = tangent.orthogonal().normalized()
        else:
            normal = (prev - tangent * prev.dot(tangent)).normalized()
        side = tangent.cross(normal)
        ring.append([Vector(point) + radius * (cos(j * tau / n) * normal + sin(j * tau / n) * side) for j in range(n)])
        prev = normal
    mesh.loops(ring, material, smooth=True)


def balcony():
    mesh = Masonry("Belvedere • gadrooned krater and gallery")
    # A return off the first visible pier, on the valley side of the steps.
    x, y = -7.53, -0.42
    end_x = -5.17
    mid = (x + end_x) / 2
    box(mesh, mid, y + 0.30, -2.65, 0.56, end_x - x, 0.96, BLOCK)
    box(mesh, mid, y - 0.03, 0.52, 0.66, end_x - x, 0.47, EDGE)
    spindle = [
        (0, 0.12, 0),
        (0.055, 0.12, 0),
        (0.07, 0.077, 0),
        (0.13, 0.06, 0),
        (0.23, 0.105, 0),
        (0.28, 0.115, 0),
        (0.33, 0.095, 0),
        (0.42, 0.053, 0),
        (0.48, 0.05, 0),
        (0.52, 0.083, 0),
        (0.56, 0.10, 0),
    ]
    for i in range(1, 8):
        lathe(mesh, (x + (end_x - x) * i / 8, y - 0.03, 0.66), spindle, n=12)
    box(mesh, mid, y - 0.03, 1.22, 1.30, end_x - x, 0.29, STONE)
    box(mesh, mid, y - 0.03, 1.30, 1.38, end_x - x, 0.39, EDGE)
    box(mesh, x, y, -2.7, 1.36, 0.82, 0.82, BLOCK)
    box(mesh, x, y, 1.36, 1.45, 0.95, 0.95, STONE)
    box(mesh, x, y, 1.45, 1.51, 1.01, 1.01, EDGE)
    # A two-handled Roman garden krater. The return lip descends inside an open bowl.
    base = (x, y, 1.51)
    lathe(
        mesh,
        base,
        [
            (0, 0.36, 0),
            (0.055, 0.39, 0),
            (0.095, 0.375, 0),
            (0.13, 0.30, 0),
            (0.16, 0.255, 0),
            (0.20, 0.245, 0),
            (0.24, 0.17, 0),
            (0.30, 0.16, 0),
            (0.34, 0.205, 0),
            (0.38, 0.245, 0),
        ],
        EDGE,
    )
    lathe(
        mesh,
        base,
        [
            (0.36, 0.21, 0),
            (0.40, 0.29, 0.012),
            (0.45, 0.39, 0.028),
            (0.55, 0.50, 0.043),
            (0.68, 0.585, 0.049),
            (0.81, 0.62, 0.038),
            (0.91, 0.626, 0.023),
            (0.93, 0.62, 0),
        ],
        STONE,
        n=112,
        flutes=14,
    )
    lathe(
        mesh,
        base,
        [
            (0.915, 0.623, 0),
            (0.943, 0.653, 0),
            (0.971, 0.653, 0),
            (0.985, 0.62, 0),
            (1.018, 0.627, 0),
            (1.033, 0.664, 0),
            (1.068, 0.663, 0),
            (1.089, 0.638, 0),
            (1.086, 0.573, 0),
            (1.045, 0.562, 0),
            (0.98, 0.555, 0),
            (0.85, 0.49, 0),
            (0.72, 0.35, 0),
            (0.687, 0.065, 0),
        ],
        EDGE,
        n=64,
    )
    # Scrolled handles frame the vessel with negative space. Their bosses hide the joints.
    for direction in (-1, 1):
        knots = [
            (0.45, 0.56, 0.058),
            (0.60, 0.61, 0.066),
            (0.73, 0.72, 0.055),
            (0.82, 0.87, 0.064),
            (0.825, 0.98, 0.073),
            (0.77, 1.04, 0.076),
            (0.704, 1.04, 0.061),
            (0.675, 0.99, 0.045),
            (0.695, 0.955, 0.032),
        ]
        tube(mesh, [((x + direction * dx, y, base[2] + dz), r) for dx, dz, r in knots], EDGE, 12)
    mesh.publish()


def statues():
    mesh = Masonry("Attic • five draped personifications")
    plinths = bpy.data.objects["Roof plinths"].data.vertices
    for i, (plinth, angle, gesture) in enumerate(
        [(0, -0.40, 0), (2, -0.18, 1), (4, 0.19, 2), (6, -0.38, 0), (9, 0.34, 1)]
    ):
        base = sum((plinths[8 * plinth + j].co for j in range(4, 8)), Vector()) / 4

        def world(p):
            x, y, z = p
            return base + Vector((x * cos(angle) - y * sin(angle), y * cos(angle) + x * sin(angle), z))

        def limb(coords, mat=EDGE, n=9):
            tube(mesh, [(world(p), rad) for p, rad in coords], mat, n)

        # Heavy folded chiton around a shifted hip. The existing finial sits inside the skirt.
        skirt = []
        for z, w, d, shift, fold, swing in [
            (0.00, 0.238, 0.210, 0, 0.013, 0),
            (0.07, 0.225, 0.194, 0, 0.019, 0.08),
            (0.23, 0.198, 0.177, -0.008, 0.020, 0.18),
            (0.55, 0.168, 0.158, -0.032, 0.017, 0.44),
            (0.79, 0.157, 0.138, -0.02, 0.015, 0.71),
            (0.90, 0.113, 0.111, 0.014, 0.010, 0.9),
            (0.99, 0.128, 0.122, 0.022, 0.008, 1),
            (1.11, 0.170, 0.126, 0.025, 0.009, 1.1),
            (1.22, 0.167, 0.105, 0.03, 0.006, 1.3),
            (1.26, 0.073, 0.07, 0.025, 0.004, 1.35),
        ]:
            ring = []
            for j in range(40):
                a = tau * j / 40
                ripple = fold * cos(8 * a + swing)
                ring.append(world((shift + (w + ripple) * cos(a), (d + ripple) * sin(a), z)))
            skirt.append(ring)
        mesh.loops(skirt, STONE, smooth=True)

        # Neck, oval face, brow, gathered hair and the end of the mantle.
        def oval(center, scale, material):
            x, y, z = center
            rx, ry, rz = scale
            rings = []
            for zf in (-0.985, -0.81, -0.47, 0, 0.50, 0.84, 0.985):
                radius = sin(acos(zf))
                rings.append(
                    [
                        world((x + rx * radius * cos(j * tau / 14), y + ry * radius * sin(j * tau / 14), z + rz * zf))
                        for j in range(14)
                    ]
                )
            mesh.loops(rings, material, smooth=True)

        oval((0.025, 0, 1.29), (0.066, 0.06, 0.10), STONE)
        oval((0.02, -0.025, 1.435), (0.106, 0.102, 0.143), EDGE)
        oval((0.02, 0.008, 1.49), (0.119, 0.109, 0.118), STONE)
        oval((0.025, 0.103, 1.45), (0.079, 0.068, 0.077), STONE)
        oval((0.034, -0.12, 1.435), (0.028, 0.043, 0.041), EDGE)
        # A diagonal mantle breaks the straight vertical pleats.
        limb(
            [
                ((-0.14, 0.04, 1.22), 0.075),
                ((-0.12, -0.095, 1.18), 0.075),
                ((-0.045, -0.13, 1.08), 0.064),
                ((0.07, -0.12, 0.99), 0.058),
                ((0.13, -0.065, 0.92), 0.052),
                ((0.105, -0.07, 0.73), 0.041),
                ((0.15, -0.08, 0.50), 0.027),
            ],
            EDGE,
        )
        sign = -1 if i % 2 else 1
        limb(
            [
                ((-0.13 * sign, 0, 1.18), 0.067),
                ((-0.20 * sign, -0.034, 0.99), 0.058),
                ((-0.18 * sign, -0.104, 0.87), 0.045),
                ((-0.093 * sign, -0.12, 0.83), 0.052),
            ],
            STONE,
        )
        # Alternating stances: hand on breast, unrolled scroll, and a raised wreath at the apex.
        arms = [
            [
                ((0.135 * sign, -0.007, 1.18), 0.069),
                ((0.231 * sign, -0.035, 1.02), 0.062),
                ((0.19 * sign, -0.14, 1.04), 0.051),
                ((0.067 * sign, -0.16, 1.13), 0.048),
            ],
            [
                ((0.14 * sign, 0, 1.17), 0.071),
                ((0.225 * sign, -0.01, 1.01), 0.061),
                ((0.31 * sign, -0.08, 1.11), 0.05),
                ((0.34 * sign, -0.09, 1.2), 0.041),
            ],
            [
                ((0.14, 0, 1.18), 0.074),
                ((0.26, -0.01, 1.27), 0.060),
                ((0.31, -0.047, 1.40), 0.048),
                ((0.345, -0.05, 1.52), 0.041),
            ],
        ]
        limb(arms[gesture], EDGE)
        if gesture == 1:
            limb([((0.30 * sign, -0.094, 1.14), 0.056), ((0.39 * sign, -0.091, 1.34), 0.055)], STONE, 12)
        if gesture == 2:
            limb(
                [
                    (
                        (0.370 + 0.116 * cos(tau * j / 24), -0.05, 1.65 + 0.13 * sin(tau * j / 24)),
                        0.021 + 0.003 * cos(tau * j / 3),
                    )
                    for j in range(25)
                ],
                STONE,
            )
    mesh.publish()


def arcades():
    mesh = Masonry("Scala • vaulted retaining arcade")
    vertices = bpy.data.objects["Stair stringers"].data.vertices
    # Each pair of stringers supplies one outer and one inner block. The blind
    # arcade follows the actual tangent of the outer wall all the way uphill.
    for index in range(19, 36, 2):
        left, right = [vertices[16 * index + i].co.copy() for i in (4, 5)]
        origin = (left + right) / 2
        tangent = (right - left).normalized()
        outward = Vector((tangent.y, -tangent.x, 0))

        def block(contour, back, front, material):
            rings = [
                [origin + u * tangent + depth * outward + Vector((0, 0, h)) for u, h in contour]
                for depth in (back, front)
            ]
            mesh.loops(rings, material)

        radius = min(0.50, (right - left).length * 0.54)
        spring = -0.85
        sill = -1.54

        def arch_point(r, a):
            return (r * cos(a), spring + r * sin(a))

        recess = [(-radius, sill), (radius, sill)] + [arch_point(radius, j * pi / 20) for j in range(21)]
        block(recess, 0.096, 0.101, SHADOW)
        for side in (-1, 1):
            x = side * (radius + 0.062)
            block([(x - 0.062, sill), (x + 0.062, sill), (x + 0.062, spring), (x - 0.062, spring)], 0.083, 0.20, STONE)
            block(
                [
                    (x - 0.087, spring - 0.05),
                    (x + 0.087, spring - 0.05),
                    (x + 0.087, spring + 0.025),
                    (x - 0.087, spring + 0.025),
                ],
                0.081,
                0.23,
                EDGE,
            )
        for j in range(9):
            a, b = (j + 0.034) * pi / 9, (j + 0.966) * pi / 9
            outer = radius + (0.175 if j == 4 else 0.116)
            contour = [arch_point(radius, a), arch_point(outer, a), arch_point(outer, b), arch_point(radius, b)]
            block(contour, 0.086, 0.217 if j == 4 else 0.191, EDGE if j in (0, 4, 8) else STONE)
        w = radius + 0.145
        block([(-w, sill - 0.07), (w, sill - 0.07), (w, sill), (-w, sill)], 0.08, 0.23, EDGE)
    mesh.publish()


def portico():
    mesh = Masonry("Portico • Ionic capitals and sanctuary pediment")
    plinths = bpy.data.objects["Colonnade"].data.vertices
    for i in range(10):
        front = sum((plinths[1024 * i + j].co for j in range(4)), Vector()) / 4
        rear = sum((plinths[1024 * i + 512 + j].co for j in range(4)), Vector()) / 4
        facing = (front - rear).normalized()
        across = Vector((-facing.y, facing.x, 0))

        def point(x, d, z):
            return Vector((front.x, front.y, z)) + across * x + facing * d

        for side in (-1, 1):
            # A connected spiral with a diminishing section gives the capital
            # an actual projecting volute under the flat abacus.
            scroll = []
            for j in range(29):
                t = j / 28
                a = pi * 0.5 + t * tau * 1.4
                rad = 0.145 * (1 - t) + 0.013
                scroll.append(
                    (point(side * (0.237 + rad * cos(a)), 0.248 + 0.031 * t, 9.748 + rad * sin(a)), 0.034 - 0.016 * t)
                )
            tube(mesh, scroll, EDGE)
        tube(mesh, [(point(x, 0.251, 9.885 - 0.13 * (x * x)), 0.030) for x in (-0.26, -0.14, 0, 0.14, 0.26)], EDGE)

    # A proper triangular gable silhouettes the small inner sanctuary between the columns.
    def pediment(shape, depths, material):
        mesh.loops([[(10.95 + x, y, z) for x, z in shape] for y in depths], material)

    pediment([(-2.1, 8.24), (2.1, 8.24), (0, 9.17)], [18.74, 18.47], SHADOW)
    pediment([(-2.22, 8.18), (2.22, 8.18), (2.22, 8.32), (-2.22, 8.32)], [18.76, 18.37], EDGE)
    for side in (-1, 1):
        triangle = [(0, 9.12), (2.18 * side, 8.22), (2.21 * side, 8.34), (0, 9.28)]
        pediment(triangle if side > 0 else list(reversed(triangle)), [18.77, 18.34], EDGE)
    wreath = [
        ((10.95 + 0.25 * cos(j * tau / 32), 18.40, 8.66 + 0.24 * sin(j * tau / 32)), 0.032 + 0.008 * cos(j * tau / 4))
        for j in range(33)
    ]
    tube(mesh, wreath, EDGE)
    mesh.publish()


def build():
    balcony()
    statues()
    arcades()
    portico()
