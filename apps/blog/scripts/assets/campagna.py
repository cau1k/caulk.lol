"""Model a terraced hill town beyond the old aqueduct and two folded Apennine ridges."""
from math import cos, exp, floor, pi, sin

import bpy


def stone(name, source, color, relief, plate=None):
    material = bpy.data.materials.get(name)
    if not material:
        material = bpy.data.materials[source].copy()
        material.name = name
    # Reuse the plates already packed in the .blend. Softer relief and a blue
    # cast put these ridges farther away than the limestone under the stairs.
    nodes = material.node_tree.nodes
    mix = next(node for node in nodes if node.type == "MIX")
    mix.inputs[7].default_value = (*color, 1)
    if plate:
        mix.inputs[6].links[0].from_node.image = plate
    for node in nodes:
        if node.type == "NORMAL_MAP":
            node.inputs["Strength"].default_value = relief
    material.diffuse_color = (*color, 1)
    return material


def ridge_plate():
    # Faraway scree reads as broad layers of rock. A low-contrast periodic
    # albedo map suppresses the near cliff's high-frequency engraved hatching.
    name = "Distant limestone strata"
    plate = bpy.data.images.get(name)
    if plate:
        return plate
    size = 64
    plate = bpy.data.images.new(name, width=size, height=size, alpha=False)
    pixels = []
    for y in range(size):
        for x in range(size):
            u, v = 2 * pi * x / size, 2 * pi * y / size
            beds = sin(2 * v + sin(u)) + .38 * sin(4 * u - 3 * v)
            tone = .57 + .038 * beds
            pixels.extend((tone * .95, tone, tone * 1.05, 1))
    plate.pixels.foreach_set(pixels)
    plate.pack()
    return plate


class Masonry:
    """Join each landscape layer into a single textured mesh, including its arcades."""

    def __init__(self):
        self.vertices = []
        self.faces = []
        self.slots = []

    def face(self, points, material=0):
        start = len(self.vertices)
        self.vertices.extend(points)
        self.faces.append(tuple(range(start, start + len(points))))
        self.slots.append(material)

    def block(self, x, y, x2, y2, base, top, material):
        low = [(x, y, base), (x2, y, base), (x2, y2, base), (x, y2, base)]
        high = [(px, py, top) for px, py, _ in low]
        self.face(high, material)
        for i in range(4):
            j = (i + 1) % 4
            self.face([low[i], low[j], high[j], high[i]], material)

    def finish(self, name, materials):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.vertices, [], self.faces)
        mesh.update()
        for material in materials:
            mesh.materials.append(material)
        uv = mesh.uv_layers.new(name="Campagna stone")
        for poly, material in zip(mesh.polygons, self.slots):
            poly.material_index = material
            normal = poly.normal
            for index in poly.loop_indices:
                x, y, z = mesh.vertices[mesh.loops[index].vertex_index].co
                if abs(normal.z) > .65:
                    u, v = x, y
                elif abs(normal.x) > abs(normal.y):
                    u, v = y, z
                else:
                    u, v = x, z
                uv.data[index].uv = (u * .52 + .12 * z, v * .55)
        old = bpy.context.scene.objects.get(name)
        if old:
            previous = old.data
            old.data = mesh
            bpy.data.meshes.remove(previous)
            mesh.name = name
        else:
            bpy.context.scene.collection.objects.link(bpy.data.objects.new(name, mesh))


def height(x, y):
    # Foundations bed into a continuous hill surface. The longitudinal spine
    # peaks underneath the acropolis, with a softer spur sloping into the valley.
    spine = 7.75 * exp(-((x + 15.7) / 10.1) ** 2 - ((y - 36.5) / 5.6) ** 2)
    spur = 2.65 * exp(-((x + 21.5) / 13.3) ** 2 - ((y - 39.7) / 7.2) ** 2)
    ripple = .28 * sin(x * .67 + y * .34) + .16 * sin(x * 1.29 - y * .48)
    return -4.02 + spine + spur + ripple


def villa(town, x, y, width, depth, rise, gable_front=False):
    # Each wall extends beneath the lowest point of the footprint. Its cornice
    # is level even when the surrounding hillside drops away underneath it.
    ground = [height(x + sx * width, y + sy * depth) for sx in (0, 1) for sy in (0, 1)]
    eave = max(ground) + rise
    town.block(x, y, x + width, y + depth, min(ground) - .35, eave, 0)
    town.block(x - .04, y - .06, x + width + .04, y + depth + .06, eave - .11, eave, 2)
    x0, x1, y0, y1 = x - .14, x + width + .14, y - .14, y + depth + .14
    a, b, c, d = (x0, y0, eave), (x1, y0, eave), (x1, y1, eave), (x0, y1, eave)
    if gable_front:
        # The flanking houses turn their gables toward the valley.
        a, b, c, d = b, c, d, a
    inset = 0 if gable_front else .15
    pitch = eave + (width if gable_front else depth) * .40
    spine = [((a[0] + d[0]) / 2 + inset * (b[0] - a[0]),
              (a[1] + d[1]) / 2 + inset * (b[1] - a[1]), pitch),
             ((b[0] + c[0]) / 2 - inset * (b[0] - a[0]),
              (b[1] + c[1]) / 2 - inset * (b[1] - a[1]), pitch)]
    town.face([a, b, spine[1], spine[0]], 1)
    town.face([c, d, spine[0], spine[1]], 1)
    town.face([d, a, spine[0]], 0 if gable_front else 1)
    town.face([b, c, spine[1]], 0 if gable_front else 1)
    # Deep shutters across a short arcade rhythm stay readable as the camera moves.
    count = max(1, floor(width / .66))
    for i in range(count):
        wx = x + width * (i + .5) / count
        town.face([(wx - .10, y - .009, eave - .54), (wx + .10, y - .009, eave - .54),
                   (wx + .10, y - .009, eave - .20), (wx - .10, y - .009, eave - .20)], 3)


def arcade(town, x, y, count, span, depth, spring, base, top):
    """Cut real semicircular vaults across the front and back of the viewing loggia."""
    pier = .18 * span
    radius = (span - pier) / 2
    for n in range(count + 1):
        center = x + n * span
        town.block(center - pier / 2, y, center + pier / 2, y + depth, base, top, 0)
    for n in range(count):
        center = x + (n + .5) * span
        for i in range(10):
            angle, next_angle = pi * i / 10, pi * (i + 1) / 10
            a, b = center + radius * cos(angle), center + radius * cos(next_angle)
            za, zb = spring + radius * sin(angle), spring + radius * sin(next_angle)
            town.face([(b, y, zb), (a, y, za), (a, y, top), (b, y, top)], 0)
            town.face([(a, y + depth, za), (b, y + depth, zb),
                       (b, y + depth, top), (a, y + depth, top)], 0)
            town.face([(a, y, za), (b, y, zb), (b, y + depth, zb), (a, y + depth, za)], 2)
    town.block(x - pier / 2 - .06, y - .07, x + count * span + pier / 2 + .06,
               y + depth + .07, top - .035, top + .11, 2)


def build():
    ridges = Masonry()
    # Two staggered, irregular spines are separated in depth. Both taper below
    # the previous landscape before reaching the column openings on the right.
    for y_center, top, knots, slot in [
        (57, 4.2, [(-44, 2), (-36, 3.8), (-27, 2.15), (-19, 2.9), (-9, 1.95)], 0),
        (47, 2.6, [(-41, 2.9), (-32, 3.1), (-26, 2.1), (-17, 2.4), (-12, 1.6)], 1),
    ]:
        def ridge_point(x, j):
            v = j / 10
            crest = y_center + 1.65 * sin(x * .17) + .55 * sin(x * .67)
            y = crest + (v - .62) * 14
            peaks = sum(h * exp(-((x - center) / 5.3) ** 2) for center, h in knots)
            rock = .50 * sin(x * .51) + .26 * sin(x * 1.04 + y * .26)
            # A ridge with distinct skyline peaks and a folded, shaded front plane.
            z = top + peaks + rock - 11.2 * abs(v - .62) ** 1.24
            z -= max(0, x + 11) * .72
            return (x, y, z)

        for i in range(69):
            x = -58 + i * .91
            for j in range(10):
                ridges.face([ridge_point(x, j), ridge_point(x + .91, j),
                             ridge_point(x + .91, j + 1), ridge_point(x, j + 1)], slot)

    for i in range(47):
        x = -38.5 + i * .75
        for j in range(31):
            y = 24.5 + j * .75
            ridges.face([(a, b, height(a, b)) for a, b in
                         [(x, y), (x + .75, y), (x + .75, y + .75), (x, y + .75)]], 2)
    strata = ridge_plate()
    ridges.finish("Folded ridges of the Campagna", [
        stone("Silver Apennine distance", "Distant ridge", (.41, .55, .65), .09, strata),
        stone("Blue-green Apennine shale", "Foothills", (.34, .49, .57), .13, strata),
        stone("Cypress hill limestone", "Slate", (.34, .42, .38), .18, strata),
    ])

    town = Masonry()
    # A staggered roofline descends along the ridge toward the old aqueduct.
    for ox, oy, w, d, h in [
        (-20.4, 36.9, 2.1, 1.0, .78), (-19.0, 37.8, 1.9, 1.2, 1.08),
        (-18.5, 35.7, 1.5, 1.1, .85), (-16.9, 37.9, 2.7, 1.45, 1.25),
        (-16.3, 35.2, 2.0, 1.15, .88), (-14.1, 36.7, 1.3, 1.15, .83),
        (-12.9, 36.2, 2.2, 1.14, .85), (-11.0, 37.3, 1.55, 1.22, .82),
        (-9.6, 37.8, 1.28, .94, .63), (-22.0, 37.8, 1.45, 1.0, .63),
    ]:
        villa(town, ox, oy, w, d, h, gable_front=ox in (-20.4, -18.5, -12.9))
    # The five-bay belvedere stands at the front of the hill. Its masonry feet
    # extend into the hill even at the lowest end of the exposed slope.
    arcade(town, -18.75, 33.65, 5, 1.26, .51, 4.35, 1.68, 5.04)
    x, y = -17.05, 36.4
    base = height(x, y) - .41
    bell = base + 2.04
    town.block(x, y, x + 1.12, y + 1.04, base - .5, bell, 0)
    town.block(x - .09, y - .08, x + 1.21, y + 1.13, bell - .13, bell + .05, 2)
    arcade(town, x + .07, y + .02, 1, .98, .96, bell + .47, bell, bell + 1.0)
    crown = bell + 1.13
    a, b = (x - .15, y - .13, crown), (x + 1.27, y - .13, crown)
    c, d = (x + 1.27, y + 1.17, crown), (x - .15, y + 1.17, crown)
    for p, q in [(a, b), (b, c), (c, d), (d, a)]:
        town.face([p, q, (x + .56, y + .52, crown + .65)], 1)
    town.finish("Campagna hill town and belvedere", [
        stone("Pale tufa of the hill town", "Travertine", (.59, .66, .71), .16),
        stone("Burnt siena roof tile", "Travertine", (1.0, .16, .08), .25),
        stone("Cream limestone cornices", "Cut edge", (.73, .77, .79), .19),
        stone("Dark cypress shutters", "Recess", (.10, .18, .17), .15),
    ])
