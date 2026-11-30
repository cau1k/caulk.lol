"""Fit cut marble slabs and two opus sectile borders to the winding treads."""
import bpy


def marble(name, tint):
    material = bpy.data.materials.get(name)
    if material is None:
        # The existing stone supplies packed grain and tangent-space relief.
        material = bpy.data.materials["Travertine"].copy()
        material.name = name
    mix = next(node for node in material.node_tree.nodes if node.type == "MIX")
    mix.inputs[7].default_value = (*tint, 1)
    material.diffuse_color = (*tint, 1)
    return material


def build():
    scene = bpy.context.scene
    treads = scene.objects["Stair treads"]
    stone = [
        marble("Honed limestone", (0.94, 0.92, 0.79)),
        marble("Honey travertine", (0.82, 0.76, 0.62)),
        marble("Pale breccia", (1.0, 1.02, 0.96)),
        marble("Verde antico", (0.15, 0.35, 0.27)),
        marble("Porphyry", (0.53, 0.22, 0.13)),
        marble("Ivory tesserae", (1.12, 1.06, 0.88)),
    ]
    vertices, faces, slots, texture = [], [], [], []
    tops = sorted((p for p in treads.data.polygons if p.normal.z > .99), key=lambda p: p.center.z)
    for index, tread in enumerate(tops):
        # A tread is trapezoidal. Interpolating along both side edges follows
        # the changing radius of the stair without stretching the border motifs.
        right_front, right_back, left_back, left_front = [
            treads.matrix_world @ treads.data.vertices[v].co for v in tread.vertices
        ]

        def tile(points, material):
            start = len(vertices)
            for across, uphill in points:
                front = left_front.lerp(right_front, across)
                back = left_back.lerp(right_back, across)
                v = front.lerp(back, uphill)
                # Shallow bedding above the existing tread leaves the exposed
                # seams and the original nosing at their actual elevations.
                vertices.append((v.x, v.y, v.z + .007))
                texture.append((v.x * .76 + index * .37, v.y * .78 + index * .19))
            faces.append(tuple(range(start, len(vertices))))
            slots.append(material)

        def strip(x0, x1, material):
            tile([(x0, .035), (x1, .035), (x1, .973), (x0, .973)], material)

        # Offset slab joints between rows, like a bonded pavement. The darker
        # joint bed is visible at the short ends of individual stones.
        cuts = ([.152, .43, .69, .848], [.152, .34, .62, .848],
                [.152, .52, .848])[index % 3]
        for slab, (a, b) in enumerate(zip(cuts, cuts[1:])):
            strip(a + .002, b - .002, (slab + index) % 3)
            if slab:
                strip(a - .0018, a + .0018, 3)
        for side in (0, 1):
            def across(x):
                return 1 - x if side else x

            for a, b, mat in [(.012, .064, 0), (.064, .072, 3),
                              (.072, .082, 5), (.142, .152, 5)]:
                strip(*sorted([across(a), across(b)]), mat)
            # Cut the lozenge out of its setting: all three stones share edges
            # and lie flush, even at the farthest corner of the camera loop.
            def band(points, slot):
                shape = [(across(.112 + x * .030), .504 + y * .469) for x, y in points]
                tile(shape[::-1] if side else shape, slot)

            rim = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
            eye = [(0, -.93), (.9, 0), (0, .93), (-.9, 0)]
            center = [(x * .64, y * .69) for x, y in eye]
            for i in range(4):
                j = (i + 1) % 4
                band([rim[i], rim[j], eye[i]], 3)
                band([rim[j], eye[j], eye[i]], 3)
                band([eye[i], eye[j], center[j], center[i]], 5)
            band(center, 4)

    name = "Opus sectile stair paving"
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    for material in stone:
        mesh.materials.append(material)
    uv = mesh.uv_layers.new(name="Cut marble")
    for polygon, slot in zip(mesh.polygons, slots):
        polygon.material_index = slot
        for loop in polygon.loop_indices:
            uv.data[loop].uv = texture[mesh.loops[loop].vertex_index]
    existing = scene.objects.get(name)
    if existing:
        old = existing.data
        existing.data = mesh
        bpy.data.meshes.remove(old)
        mesh.name = name
    else:
        scene.collection.objects.link(bpy.data.objects.new(name, mesh))
