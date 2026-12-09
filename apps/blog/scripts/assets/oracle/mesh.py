"""A small Y-up mesh builder for the oracle's low-poly glTF. Each pivot batches its own faces."""

import math
import random
import bpy
from mathutils import Vector

rng = random.Random(41)
TAU = math.tau


def linear(c):
    s = c / 255
    return s / 12.92 if s <= 0.04045 else ((s + 0.055) / 1.055) ** 2.4


def pigment(name, glow=False):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    shader = tree.nodes.get("Principled BSDF")
    color = tree.nodes.new("ShaderNodeVertexColor")
    color.layer_name = "Pigment"
    tree.links.new(color.outputs["Color"], shader.inputs["Base Color"])
    shader.inputs["Roughness"].default_value = 0.88
    if glow:
        # The runtime gives the emissive mesh an unlit vertex-color material.
        shader.inputs["Emission Strength"].default_value = 0.35
    return mat


def pivot(name, parent=None, at=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    obj.location = at
    return obj


class Part:
    def __init__(self, parent):
        self.parent = parent
        self.verts, self.faces, self.colors = [], [], []

    def face(self, points, color):
        self.faces.append(tuple(range(len(self.verts), len(self.verts) + len(points))))
        self.verts.extend(points)
        tint = rng.uniform(0.91, 1.07)
        self.colors.append(
            tuple(min(1.0, linear(int(color[i : i + 2], 16)) * tint) for i in (0, 2, 4))
            + (1.0,)
        )

    def lathe(self, center, rings, color, sides=8, phase=0):
        x, y, z = center
        rows = [
            [
                (
                    x + rx * math.sin(TAU * i / sides + phase),
                    y + h,
                    z + rz * math.cos(TAU * i / sides + phase),
                )
                for i in range(sides)
            ]
            for h, rx, rz in rings
        ]
        for row, upper in zip(rows, rows[1:]):
            for i in range(sides):
                j = (i + 1) % sides
                self.face([row[i], row[j], upper[j], upper[i]], color)
        self.face(rows[0][::-1], color)
        self.face(rows[-1], color)

    def gem(self, center, scale, color, sides=8):
        x, y, z = scale
        self.lathe(
            center,
            [
                (-y, 0.18 * x, 0.18 * z),
                (-y * 0.56, 0.82 * x, 0.82 * z),
                (0, x, z),
                (y * 0.65, 0.75 * x, 0.75 * z),
                (y, 0.12 * x, 0.12 * z),
            ],
            color,
            sides,
        )

    def rod(self, start, end, r1, r2, color, sides=6):
        a, b = Vector(start), Vector(end)
        axis = (b - a).normalized()
        side = axis.cross(
            Vector((0, 0, 1)) if abs(axis.z) < 0.9 else Vector((0, 1, 0))
        ).normalized()
        up = axis.cross(side)
        ring = [
            math.cos(TAU * i / sides) * side + math.sin(TAU * i / sides) * up
            for i in range(sides)
        ]
        for i in range(sides):
            j = (i + 1) % sides
            self.face(
                [
                    a + ring[i] * r1,
                    a + ring[j] * r1,
                    b + ring[j] * r2,
                    b + ring[i] * r2,
                ],
                color,
            )
        self.face([a + d * r1 for d in reversed(ring)], color)
        self.face([b + d * r2 for d in ring], color)

    def plate(self, outline, z, ridge, color):
        """Faceted relief built around an artist-placed raised point."""
        points = [(x, y, z) for x, y in outline]
        for i, pt in enumerate(points):
            self.face([pt, points[(i + 1) % len(points)], ridge], color)

    def box(self, center, size, color):
        x, y, z = center
        a, b, c = [s / 2 for s in size]
        pts = [
            (x + dx * a, y + dy * b, z + dz * c)
            for dx, dy, dz in [
                (-1, -1, 1),
                (1, -1, 1),
                (1, 1, 1),
                (-1, 1, 1),
                (-1, -1, -1),
                (1, -1, -1),
                (1, 1, -1),
                (-1, 1, -1),
            ]
        ]
        for face in [
            (0, 1, 2, 3),
            (5, 4, 7, 6),
            (1, 5, 6, 2),
            (4, 0, 3, 7),
            (3, 2, 6, 7),
            (4, 5, 1, 0),
        ]:
            self.face([pts[i] for i in face], color)

    def finish(self, material, label="relief"):
        data = bpy.data.meshes.new(self.parent.name + label)
        data.from_pydata(self.verts, [], self.faces)
        data.update()
        color = data.color_attributes.new(
            name="Pigment", type="FLOAT_COLOR", domain="CORNER"
        )
        uv = data.uv_layers.new(name="Patina")
        for face, rgba in zip(data.polygons, self.colors):
            normal = face.normal
            axes = (
                (0, 2)
                if abs(normal.y) > 0.72
                else (2, 1)
                if abs(normal.x) > 0.72
                else (0, 1)
            )
            for idx in face.loop_indices:
                color.data[idx].color = rgba
                pt = data.vertices[data.loops[idx].vertex_index].co
                uv.data[idx].uv = (pt[axes[0]] * 0.75, pt[axes[1]] * 0.75)
        obj = bpy.data.objects.new(data.name, data)
        bpy.context.collection.objects.link(obj)
        obj.parent = self.parent
        data.materials.append(material)
        return obj
