"""Check actual posed geometry in the saved Blender file before packing for the web."""

import bpy

scene = bpy.context.scene
actor = scene.objects["Orator"]
skeleton = actor.pose.bones
body = next(part for part in scene.objects if part.name.startswith("Senator"))
groups = {group.index: group.name for group in body.vertex_groups}
weighted = {
    groups[group.group]
    for vertex in body.data.vertices
    for group in vertex.groups
    if group.weight > 0.01
}
for side in ("R", "L"):
    for bone in ("Femur", "Tibia", "Foot", "Clavicle", "Humerus", "Radius", "Wrist", "Index.02"):
        assert f"{bone}.{side}" in weighted, f"No skin attached to {bone}.{side}"
for vertex in body.data.vertices:
    assert abs(sum(group.weight for group in vertex.groups) - 1) < 0.0001

# Bone space is in metres. Compare the full reach against the hand-supported
# rest and check both ends of each leg through the transition.
scene.frame_set(scene.timeline_markers["Rest"].frame)
at = {bone.name: bone.head.copy() for bone in skeleton}
for f in range(50, 106):
    scene.frame_set(f)
    for name in ("Foot.L", "Foot.R", "Radius.R"):
        assert (skeleton[name].head - at[name]).length < 0.0001, (f, name)
    for side in ("R", "L"):
        for proximal, distal in (("Femur", "Tibia"), ("Tibia", "Foot"), ("Humerus", "Radius")):
            gap = skeleton[f"{proximal}.{side}"].tail - skeleton[f"{distal}.{side}"].head
            assert gap.length < 0.0001, (f, side, proximal, gap)

scene.frame_set(scene.timeline_markers["Address the reader"].frame)
for joint, low, high in (
    ("Pelvis", 0.002, 0.018),
    ("Tibia.R", 0.007, 0.04),
    ("Humerus.R", 0.03, 0.11),
    ("Humerus.L", 0.025, 0.13),
    ("Skull", 0.11, 0.24),
):
    travel = (skeleton[joint].head - at[joint]).length
    print(joint, round(1000 * travel, 1), "mm")
    assert low < travel < high, (joint, travel)

# Require every digit to deform the mesh and the native drivers to survive
# saving and reopening. The anatomy collection is for inspection only.
assert set(skeleton.keys()) == weighted
guides = bpy.data.collections["Muscles and tendons"]
assert guides.hide_render
assert all(part.modifiers["Attachments"].object == actor for part in guides.objects)
assert len(guides.objects) == 79
keys = body.data.shape_keys.key_blocks
assert keys["Support relief"].value == 1
assert keys["Release relief"].value == 0
scene.frame_set(66)
assert keys["Lid compression"].value > 0.9
scene.frame_set(139)
assert keys["Lip corners"].value == 1
print(
    "Verified",
    len(skeleton),
    "weighted bones and",
    len(guides.objects),
    "muscle and tendon paths",
)

# Fibres must be driven once. A second armature (e.g. from the mantle)
# silently doubles their excursion even when the guides are camera-hidden.
for part in guides.objects:
    assert len(part.modifiers) == 1, (part.name, list(part.modifiers.keys()))
    assert len(part.vertex_groups) == 2, part.name
    assert all(group.name in skeleton for group in part.vertex_groups), part.name
