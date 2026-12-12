"""A stationary gate lets the camera and the statue run on independent clocks."""

import sys

import bpy
from anatomy import bind
from breath import columns, depths, inhale, rig, wind
from motion import act
from studio import scene


def background(root, cam):
    # Window Y increases upward. Keep the last sliver of the robe and knees
    # in the movie at the table, where the two lenses see the same contact.
    mask = {}
    for part in root.children_recursive:
        if part.type not in ("MESH", "CURVE"):
            continue
        for slot in part.material_slots:
            original = slot.material
            if original not in mask:
                mat = original.copy()
                n, link = mat.node_tree.nodes, mat.node_tree.links.new
                pos = n.new("ShaderNodeSeparateXYZ")
                link(n.new("ShaderNodeTexCoord").outputs["Window"], pos.inputs[0])
                above = n.new("ShaderNodeMath")
                above.operation = "GREATER_THAN"
                link(pos.outputs["Y"], above.inputs[0])
                above.inputs[1].default_value = 0.5 - 0.145 * cam.data.lens / 46
                only = n.new("ShaderNodeMath")
                only.operation = "MULTIPLY"
                link(
                    n.new("ShaderNodeLightPath").outputs["Is Camera Ray"],
                    only.inputs[0],
                )
                link(above.outputs[0], only.inputs[1])
                mix = n.new("ShaderNodeMixShader")
                link(only.outputs[0], mix.inputs[0])
                link(n["Principled BSDF"].outputs[0], mix.inputs[1])
                link(n.new("ShaderNodeBsdfTransparent").outputs[0], mix.inputs[2])
                link(mix.outputs[0], n["Material Output"].inputs[0])
                mask[original] = mat
            slot.material = mask[original]
    scene.cycles.transparent_max_bounces = 64


def render(root, cam, dest, finish):
    stone = next(o for o in root.children if o.name.startswith("Senator"))
    bones = bind(root, stone)
    for i in range(25):
        act(bones, i + 1, turn=(i - 12) / 12)
    # A quadratic arc joins the halfway point of either book glance to
    # the first third of the lift. Both ends are tangent to the main paths.
    for start, side in ((25, -1), (37, 1)):
        for i in range(1, 13):
            t = i / 13
            act(bones, start + i, turn=side * 0.5 * (1 - t) ** 2, lift=0.3 * t * t)
    # One continuous rise through eye contact to the moon. Sample the same
    # thirteen positions around eye contact with increasing jaw excursion,
    # so speech and a nod can run independently without a pasted-on face.
    for i in range(1, 57):
        lift = min(1, i / 40)
        sky = max(0, (i - 40) / 16)
        act(bones, 49 + i, lift=lift, sky=sky)
        if 33 <= i <= 45:
            for step in range(3):
                act(bones, 106 + i - 33 + 13 * step, lift=lift, sky=sky, jaw=(step + 1) / 3)
    for i in range(12):
        act(bones, 145 + i, flex=i / 11)
    # Repeat complete poses, including the arm and head occluding the
    # chest, so the shoulder receives their shadows at each inclination.
    for row in range(depths):
        start = inhale + row * columns
        for i in range(5):
            act(bones, start + i, turn=(i - 2) / 2)
        for i in range(1, 15):
            act(bones, start + 4 + i, lift=i / 14)
    act(bones, wind)
    rig(root)
    parts = set(root.children_recursive)
    for part in scene.objects:
        if part not in parts and part.type in ("MESH", "CURVE"):
            part.visible_camera = False
    scene.compositing_node_group = None
    scene.render.film_transparent = True
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.resolution_x = 660
    scene.render.resolution_y = 620
    scene.cycles.samples = 20
    cam.data.lens = 46 / 0.62
    cam.data.shift_y = 0.15 / 0.62
    cam.data.dof.use_dof = False
    scene.render.filepath = "//renders/pose"
    scene.frame_set(89)
    if "save" in sys.argv:
        bpy.ops.file.pack_all()
        bpy.ops.wm.save_as_mainfile(filepath=str(dest / "attention.blend"), compress=True)
    if finish:
        scene.render.filepath = str(dest / "pose")
        bpy.ops.render.render(animation=True)
        return
    for f in [1, 13, 25, 32, 44, 59, 69, 79, 89, 105, 139, 156, 213]:
        scene.frame_set(f)
        scene.render.filepath = str(dest / f"view{f}.png")
        bpy.ops.render.render(write_still=True)
