"""Model the planted limestone banks in the existing Roman terrace Blender scene."""

import math
import struct
import tempfile
import zlib
from array import array
from pathlib import Path
from random import Random

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

TAU = math.tau
ROCK = "Stratified limestone shelves"
GARDEN = "Aloes and flowering asphodel"
PLATE = "Limestone garden studies"
STONE = (
    "Stair treads", "Stair stringers", "Stair piers", "Tread nosings",
    "Stair balusters", "Handrails", "Curved terrace and entablature",
    "Colonnade", "Terrace retaining masonry", "Podium piers", "Podium panels",
    "Aqueduct arches", "Aqueduct piers", "Grove trunks and branches",
)


def garden_material():
    """One packed plate: blade, succulent, ochre bloom, stem, shale, limestone."""
    if material := bpy.data.materials.get(PLATE):
        return material
    width, height = 160, 288
    rng = Random(391)
    crag = bpy.data.images["Crag.jpg"]
    crag_width, crag_height = crag.size
    crag_pixels = array("f", [0]) * (crag_width * crag_height * 4)
    crag.pixels.foreach_get(crag_pixels)
    pixels = bytearray()
    for y in range(height):
        pixels.append(0)
        band, fy = divmod(height - 1 - y, height // 6)
        v = fy / (height // 6 - 1)
        for x in range(width):
            u = x / (width - 1)
            grain = rng.uniform(-3, 3)
            if band < 2:
                center = 1 - abs(2 * u - 1)
                vein = 25 * math.exp(-abs(u - .5) * 60)
                ridges = 5 * math.cos(TAU * (8 * u + .6 * v)) + 3 * math.cos(TAU * (32 * u + v))
                edge = 41 * max(0, 1 - center * 11)
                base = (64, 109, 88) if band == 0 else (76, 135, 127)
                light = 23 * v + vein + ridges + edge + grain
            elif band == 2:
                base = (189, 104, 34)
                light = 43 * v + 7 * math.cos(TAU * u * 7) + grain
            elif band == 3:
                base = (72, 86, 43)
                light = 22 * u + 6 * math.cos(TAU * u * 4) + grain
            else:
                # Carry the terrace rock's original faults and fossil inclusions
                # into the new exposures, with a lighter, freshly cleaved face.
                sx = int((u * .74 + .18 * v) * (crag_width - 1))
                sy = int((v * .63 + (band - 4) * .17) * (crag_height - 1))
                index = (sy * crag_width + sx) * 4
                rock_rgb = [max(0, c)**(1 / 2.2) * 255 for c in crag_pixels[index:index + 3]]
                tone = (57, 46, 35) if band == 4 else (143, 135, 109)
                base = tuple(.66 * channel + .34 * pigment for channel, pigment in zip(rock_rgb, tone))
                bedding = 6 * v + .17 * math.sin(TAU * u) + .1 * math.sin(TAU * u * 3)
                light = 8 * math.sin(TAU * bedding) - 15 * max(0, math.cos(TAU * bedding))**12
                light += 9 * math.sin(TAU * (2.1 * u - 1.2 * v)) + grain
            pixels.extend(max(0, min(255, round(channel + light))) for channel in base)
    def chunk(kind, payload):
        return struct.pack(">I", len(payload)) + kind + payload + struct.pack(">I", zlib.crc32(kind + payload))
    with tempfile.TemporaryDirectory() as directory:
        path = Path(directory) / "Garden studies.png"
        header = struct.pack(">2I5B", width, height, 8, 2, 0, 0, 0)
        path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header)
                         + chunk(b"IDAT", zlib.compress(pixels)) + chunk(b"IEND", b""))
        image = bpy.data.images.load(str(path))
        image.pack()
    material = bpy.data.materials.new(PLATE)
    material.use_nodes = True
    shader = material.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = .84
    tex = material.node_tree.nodes.new("ShaderNodeTexImage")
    tex.image = image
    material.node_tree.links.new(tex.outputs["Color"], shader.inputs["Base Color"])
    return material


class Mesh:
    """UV coordinates follow each blade and each exposed bedding plane."""

    def __init__(self):
        self.vertices = []
        self.faces = []
        self.uvs = []

    def patch(self, points, faces, coordinates, band):
        start = len(self.vertices)
        self.vertices.extend(points)
        self.faces.extend(tuple(start + j for j in face) for face in faces)
        self.uvs.extend((.012 + .976 * u, (band + .04 + .92 * v) / 6) for u, v in coordinates)

    def extend(self, part):
        start = len(self.vertices)
        self.vertices.extend(part.vertices)
        self.faces.extend(tuple(start + i for i in face) for face in part.faces)
        self.uvs.extend(part.uvs)

    def finish(self, name, material):
        data = bpy.data.meshes.new(name)
        data.from_pydata(self.vertices, [], self.faces)
        data.materials.append(material)
        data.update()
        uv = data.uv_layers.new(name="Garden plate")
        uv.data.foreach_set("uv", [v for loop in data.loops for v in self.uvs[loop.vertex_index]])
        obj = bpy.data.objects.new(name, data)
        bpy.context.scene.collection.objects.link(obj)
        return obj


def bvh(objects):
    vertices, faces = [], []
    for obj in objects:
        offset = len(vertices)
        vertices.extend(obj.matrix_world @ v.co for v in obj.data.vertices)
        faces.extend(tuple(i + offset for i in p.vertices) for p in obj.data.polygons)
    return BVHTree.FromPolygons(vertices, faces)


def slabs(mesh, x, y, z, radius, thickness, turn, rng):
    # Outward-dipping beds part along irregular bedding joints. Broad caps catch
    # the light while the projecting lips shade narrow muddy seams beneath.
    count = rng.randrange(7, 11)
    angular = [(i + rng.uniform(-.17, .17)) * TAU / count for i in range(count)]
    extent = [rng.uniform(.72, 1.17) for _ in angular]
    crest = [rng.uniform(-.27, .24) for _ in angular]
    pitch = rng.uniform(-.31, .24)
    top = []
    for height, dilation, finish in [(-.68, .72, 4), (-.34, 1, 5), (.03, .96, 5),
                                     (.12, .88, 4), (.24, 1.02, 4), (.76, .95, 5), (1, .73, 5)]:
        ring = []
        for a, factor, fault in zip(angular, extent, crest):
            dx = radius * factor * dilation * math.cos(a)
            dy = radius * .53 * factor * dilation * math.sin(a)
            ring.append((x + dx * math.cos(turn) - dy * math.sin(turn),
                         y + dx * math.sin(turn) + dy * math.cos(turn),
                         z + thickness * (height + fault + rng.uniform(-.10, .10)) + pitch * dx))
        if top:
            for i in range(count):
                j = (i + 1) % count
                mesh.patch([top[i], top[j], ring[j], ring[i]], [(0, 1, 2, 3)],
                           [(.02, .06), (.96, .06), (.94, .9), (.03, .91)], finish)
        top = ring
    peak = (x + radius * .08, y, z + thickness * 1.06)
    for i, a in enumerate(angular):
        j = (i + 1) % count
        mesh.patch([peak, top[i], top[j]], [(0, 1, 2)],
                   [(.5, .52), (.5 + .46 * math.cos(a), .5 + .46 * math.sin(a)),
                    (.5 + .46 * math.cos(angular[j]), .5 + .46 * math.sin(angular[j]))], 5)


def rosette(mesh, x, y, z, size, rng):
    phase = rng.uniform(0, TAU)
    for n in range(19):
        inner = n / 19
        a = phase + n * 2.39996 + rng.uniform(-.16, .16)
        reach = size * (1.06 - inner * .89) * rng.uniform(.83, 1.11)
        height = size * (.37 + .71 * inner) * rng.uniform(.86, 1.18)
        breadth = size * (.142 - inner * .072)
        points, uv = [], []
        for t, width in [(0, .15), (.25, .83), (.55, 1), (.76, .64), (1, .015)]:
            twist = a + .14 * t
            dx, dy = math.cos(twist), math.sin(twist)
            horizontal = reach * (.1 + t**1.36)
            rise = height * (math.sin(t * 1.78) - .30 * (1 - inner) * t**4)
            for k in (-1, 0, 1):
                points.append((x + dx * horizontal - k * dy * breadth * width,
                               y + dy * horizontal + k * dx * breadth * width,
                               z + rise + (1 - abs(k)) * breadth * width * .53))
                uv.append(((k + 1) * .5, t))
        faces = [(j, j + 3, j + 4, j + 1) for j in range(12) if j % 3 != 2]
        mesh.patch(points, faces, uv, int(n % 4 != 0))


def stem(mesh, a, b, radius_a, radius_b, band):
    A, B = Vector(a), Vector(b)
    axis = (B - A).normalized()
    side = axis.cross(Vector((1, 0, 0))).normalized()
    cross = axis.cross(side)
    pts, uv = [], []
    for k, (p, r) in enumerate([(A, radius_a), (B, radius_b)]):
        for i in range(6):
            angle = TAU * i / 5
            pts.append(tuple(p + r * (math.cos(angle) * side + math.sin(angle) * cross)))
            uv.append((i / 5, k))
    mesh.patch(pts, [(i, i + 1, i + 7, i + 6) for i in range(5)], uv, band)


def flowers(mesh, x, y, z, size, rng):
    # A branched flower spike with drooping, individual trumpet-shaped blooms.
    for stalk in range(3):
        phase = rng.random() * TAU
        h = size * (1.38 - stalk * .21)
        a = Vector((x, y, z + size * .07))
        top = a + Vector((size * .30 * math.cos(phase), size * .30 * math.sin(phase), h))
        stem(mesh, a, top, size * .022, size * .011, 3)
        for j in range(14):
            t = j / 14
            az = phase + j * 2.39996
            r = (1 - .67 * t) * size
            start = a.lerp(top, .65 + .35 * t)
            elbow = start + Vector((r * .09 * math.cos(az), r * .09 * math.sin(az), .017 * size))
            end = elbow + Vector((r * .029 * math.cos(az), r * .029 * math.sin(az), -r * .10))
            stem(mesh, start, elbow, r * .013, r * .017, 3)
            stem(mesh, elbow, end, r * .017, r * .029, 2)


def build():
    """Replace the two authored meshes, leaving the rest of the terrace in place."""
    for name in (GARDEN, ROCK):
        if old := bpy.data.objects.get(name):
            data = old.data
            bpy.data.objects.remove(old, do_unlink=True)
            if data.users == 0:
                bpy.data.meshes.remove(data)
    material = garden_material()
    ground = [bpy.data.objects[n] for n in ("Hillside", "Limestone outcrops")]
    masonry = [bpy.data.objects[n] for n in STONE]
    # The gallery and its foreground krater share the west planting bank.
    gallery = bpy.data.objects.get("Belvedere • gadrooned krater and gallery")
    if gallery is not None:
        masonry.append(gallery)
    obstruction = bvh(masonry)
    terrain = bvh(ground)
    rng = Random(14062)

    def surface(x, y):
        point, *_ = terrain.ray_cast((x, y, 25), (0, 0, -1), 45)
        return point.z if point is not None else None

    def clear(part):
        return not obstruction.overlap(BVHTree.FromPolygons(part.vertices, part.faces))

    rocks = Mesh()
    # Benches run parallel to the exposed east bank. Keep gaps between groups
    # for pockets of soil; the small western outcrop frames the first steps.
    for cx, cy, radius, height, az in [
        (2.5, 6.7, 1.35, .78, .45), (4.2, 8.2, 1.9, .94, .31),
        (7.2, 10.7, 1.65, .86, .15), (10.1, 11.85, 1.8, .99, .45),
        (13.0, 7.3, 1.5, .84, -.21), (9.5, 4.2, 1.9, .93, .27),
        (6.8, 4.0, 1.15, .58, -.45), (-8.75, 4.15, 1.32, .69, .4),
        (-7.1, 3.3, .9, .58, -.28), (2.6, 2.5, 1.12, .68, -.17),
    ]:
        for delta, scale in [((0, 0), 1), ((-.62, .49), .68), ((.66, -.29), .55)]:
            x, y = cx + radius * delta[0], cy + radius * delta[1]
            z = surface(x, y)
            if z is None:
                continue
            part = Mesh()
            slabs(part, x, y, z - height * .12, radius * scale, height * scale, az, rng)
            if clear(part):
                rocks.extend(part)
    rock_object = rocks.finish(ROCK, material)
    terrain = bvh([*ground, rock_object])

    plants = Mesh()
    # Foreground specimens occupy the outer bends; younger offsets settle
    # around the big silvery rosettes. Stalks are deliberately sparse.
    for x, y, size, bloom in [
        (-7.0, 1.05, 1.10, True), (-8.25, 2.0, .71, False), (-8.5, 1.1, .84, True),
        (-7.4, 3.45, .65, False), (-7.48, 5.4, .67, True),
        (1.85, 3.63, 1.24, False), (2.9, 4.57, .84, True),
        (2.60, 7.82, .63, True), (4.14, 8.64, .61, False),
        (5.4, 9.6, .77, True), (7.1, 10.2, .64, False),
        (10.1, 11.1, .90, True), (12.7, 7.72, .72, False),
        (9.4, 4.1, .98, True), (7.95, 4.85, .68, False),
        (5.7, 3.05, .73, True), (6.7, 8.2, .52, False),
    ]:
        phase = rng.uniform(0, TAU)
        for i, scale in enumerate((1, .46, .34)):
            angle = phase + i * 1.82
            px = x + (size * .84 * math.cos(angle) if i else 0)
            py = y + (size * .84 * math.sin(angle) if i else 0)
            pz = surface(px, py)
            if pz is None:
                continue
            part = Mesh()
            rosette(part, px, py, pz - size * .07 * scale, size * scale, rng)
            if bloom and i == 0:
                flowers(part, px, py, pz, size * .94, rng)
            if clear(part):
                plants.extend(part)
    plants.finish(GARDEN, material)
    split_canopies()


def split_canopies():
    """Open the umbrella crown and articulate the three cypress spires framing it."""
    canopy = bpy.data.objects["Stone pine and cypress canopy"].data
    # The source grove joins its separate botanical parts by material. An island
    # is one branch tip, leaf cushion or a cypress's central needle mantle.
    if canopy.get("garden_split_crowns"):
        return
    neighbors = [[] for _ in canopy.vertices]
    for edge in canopy.edges:
        i, j = edge.vertices
        neighbors[i].append(j)
        neighbors[j].append(i)
    seen = set()
    rng = Random(8521)
    needles, timber = Mesh(), Mesh()
    for first in range(len(neighbors)):
        if first in seen:
            continue
        island, pending = [], [first]
        seen.add(first)
        while pending:
            i = pending.pop()
            island.append(canopy.vertices[i])
            for j in neighbors[i]:
                if j not in seen:
                    seen.add(j)
                    pending.append(j)
        center = sum((v.co for v in island), Vector()) / len(island)
        x, y, z = center
        if len(island) in (25, 40) and z > 3.7 and math.hypot(x + 4.9, y - 26.2) < 4.6:
            # Reveal the fork below each pad; the crown is a set of spreading
            # fans with separated shoulders and glimpses of sky along the rim.
            large = len(island) == 40
            extension = max((v.co.xy - center.xy).length for v in island)
            for v in island:
                d = v.co - center
                v.co = center + Vector((d.x * .61, d.y * .63, d.z * (.45 if large else .66)))
            if large:
                for j in range(7):
                    a = j * TAU / 7 + rng.uniform(-.24, .24)
                    u = Vector((math.cos(a), math.sin(a), 0))
                    side = Vector((-u.y, u.x, 0))
                    start = center + u * extension * .30 - Vector((0, 0, .22))
                    fork = start + u * extension * .50 + Vector((0, 0, rng.uniform(-.16, .08)))
                    end = fork + u * extension * rng.uniform(.32, .70) + Vector((0, 0, rng.uniform(.03, .29)))
                    stem(timber, start, fork, .049, .034, 3)
                    stem(timber, fork, end, .034, .016, 3)
                    for k in (-1, 0, 1):
                        reach = end + side * extension * k * rng.uniform(.19, .31)
                        tuft(needles, reach, u, rng.uniform(.33,.54), rng.uniform(.22,.34), rng.uniform(.20,.36), rng)
        if len(island) == 108 and min(math.hypot(x-tx, y-ty) for tx,ty in [(1.3,26.2),(.1,24.9),(-6.9,22.9)]) < .4:
            floor, top = min(v.co.z for v in island), max(v.co.z for v in island)
            radius = max((v.co.xy - center.xy).length for v in island)
            for v in island:
                dx, dy = v.co.x - x, v.co.y - y
                v.co.x, v.co.y = x + .50 * dx, y + .50 * dy
            for j in range(69):
                t = (j + .5) / 69
                a = 2.39996 * j + rng.uniform(-.22,.22)
                u = Vector((math.cos(a), math.sin(a), 0))
                tz = floor + (top - floor) * t
                mantle = radius * math.sin(math.pi * (.055 + .90 * t))**.85 * (1.18-.48*t)
                spread = mantle * rng.uniform(.79,1.05)
                at = Vector((x,y,tz)) + u * spread
                length = radius * (.12+.22*math.sin(t * math.pi))
                height = length * rng.uniform(1.22,1.86)
                tuft(needles, at, u, length, length*.48, height, rng)
                tuft(needles, at - u*.12 + Vector((-u.y,u.x,.04))*.18, u, length*.73, length*.32, height*.71, rng)
    canopy.update()
    for part, name, mat in [(needles, "Needle sprays on the belvedere grove", "Foliage"),
                            (timber, "Visible forks of the great stone pine", "Bark")]:
        # Both use the grove's existing packed pine and bark plates at its original scale.
        part.uvs = [((p[0]+.48*p[1])/.81, (p[2]+.67*p[1])/.87) for p in part.vertices]
        obj = part.finish(name, bpy.data.materials[mat])
        for polygon in obj.data.polygons:
            polygon.use_smooth = True
    canopy["garden_split_crowns"] = True


def tuft(mesh, pos, direction, length, width, height, rng):
    side = Vector((-direction.y, direction.x, 0))
    points, uvs = [], []
    for t, breadth, lift in [(-.8,.12,-.08), (-.43,.88,0), (.05,1,.14), (.54,.69,.43), (1,.02,.97)]:
        for k in range(6):
            a = TAU * k / 6
            local = (direction * length * t + side * width * breadth * math.cos(a)
                     + Vector((0, 0, height * (lift + .36 * breadth * math.sin(a)))))
            points.append(pos + local * rng.uniform(.87,1.11))
            uvs.append((0,0))
    faces = [(i*6+k,i*6+(k+1)%6,(i+1)*6+(k+1)%6,(i+1)*6+k) for i in range(4) for k in range(6)]
    mesh.patch(points,faces,uvs,0)
