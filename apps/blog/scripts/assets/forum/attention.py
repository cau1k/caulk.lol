"""A stationary gate lets the camera and the statue run on independent clocks."""

import sys

import bpy
from breath import rig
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
    parts = set(root.children_recursive)
    for part in parts:
        if part.type == "MESH" and part.data.shape_keys:
            for shape in list(part.data.shape_keys.key_blocks)[1:]:
                shape.mute = False
    bpy.data.objects["Nape"].animation_data.action_influence = 1
    rig(root)
    for part in scene.objects:
        if part not in parts and part.type in ("MESH", "CURVE"):
            part.visible_camera = False
    scene.compositing_node_group = None
    scene.render.film_transparent = True
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.resolution_x = 660
    scene.render.resolution_y = 620
    scene.cycles.samples = 22
    cam.data.lens = 46 / 0.62
    cam.data.shift_y = 0.15 / 0.62
    cam.data.dof.use_dof = False
    scene.render.filepath = "//renders/pose"
    scene.frame_set(21)
    if "save" in sys.argv:
        bpy.ops.file.pack_all()
        bpy.ops.wm.save_as_mainfile(
            filepath=str(dest / "attention.blend"), compress=True
        )
    if finish:
        scene.render.filepath = str(dest / "pose")
        bpy.ops.render.render(animation=True)
        return
    for f in [1, 21, 41, 60, 78, 79, 90, 104]:
        scene.frame_set(f)
        scene.render.filepath = str(dest / f"view{f}.png")
        bpy.ops.render.render(write_still=True)
