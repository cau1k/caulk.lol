"""Check actual posed geometry in the saved Blender file before packing for the web."""

import sys
from math import asin, atan2, degrees, radians
from pathlib import Path

import bpy
from mathutils import Quaternion, Vector

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from skeleton import neck_limits
from skin import front, up
from skin import side as across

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
# Fibres must be driven once. A second armature (e.g. from the mantle)
# silently doubles their excursion even when the guides are camera-hidden.
for part in guides.objects:
    assert len(part.modifiers) == 1, (part.name, list(part.modifiers.keys()))
    assert len(part.vertex_groups) == 2, part.name
    assert all(group.name in skeleton for group in part.vertex_groups), part.name


def orientation(bone):
    return bone.matrix.to_quaternion() @ bone.bone.matrix_local.to_quaternion().inverted()


def local_rotation(bone):
    return actor.convert_space(
        pose_bone=bone, matrix=bone.matrix, from_space="POSE", to_space="LOCAL"
    ).to_quaternion()


neck = [skeleton[name] for name in neck_limits]
# A limit is a stop for edits. Hitting it during playback would flatten
# part of the curve, especially while reversing or blending speech poses.
for f in range(scene.frame_start, scene.frame_end + 1):
    scene.frame_set(f)
    for joint in neck:
        actual = local_rotation(joint)
        assert abs(actual.dot(joint.rotation_quaternion.normalized())) > 0.999999, (f, joint.name)


# Measure the rendered face in statue space. Per-joint limits alone miss roll
# accumulated across a bent spine. The scan's positive depth points inward.
reader = scene.timeline_markers["Address the reader"].frame
moon = scene.timeline_markers["Moon"].frame
elevations, rolls, headings = [], [], []
for f in range(reader - 1, moon + 1):
    scene.frame_set(f)
    for joint in neck:
        assert (joint.head - joint.parent.tail).length < 0.0001, (f, joint.name)
    q = orientation(skeleton["Skull"])
    gaze = q @ -Vector(front)
    headings.append(degrees(atan2(gaze.x, -gaze.y)))
    elevations.append(degrees(asin(gaze.z)))
    rolls.append(degrees(atan2((q @ Vector(across)).z, (q @ Vector(up)).z)))
assert max(map(abs, rolls)) < 8, ("Head roll", rolls)
assert max(rolls) - min(rolls) < 4, ("Head roll drift", rolls)
assert 6 < elevations[-1] < 13, ("Moon gaze", elevations[-1])
assert all(0 < b - a < 2 for a, b in zip(elevations, elevations[1:])), elevations
# His lateral turn reverses at eye contact. Keep the change of speed
# through that key within the same envelope as the rest of the arc.
assert all(abs(c - 2 * b + a) < 0.6 for a, b, c in zip(headings, headings[1:], headings[2:])), (
    headings
)

# The throat behind the hinge must stay with the neck during a vowel.
for v in body.data.vertices:
    if v.co.x < 0.4 and v.co.z > 1.4:
        for g in v.groups:
            if groups[g.group] == "Mandible":
                assert g.weight < 0.01, (v.index, g.weight)

# Deliberately overdrive each axis in both directions. Check the evaluated
# local transform after constraints, since raw keys still contain the input.
for bone in neck:
    assert bone.bone.use_connect, bone.name
    for i, axis in enumerate(((1, 0, 0), (0, 1, 0), (0, 0, 1))):
        for sign, stop in zip((-1, 1), neck_limits[bone.name][i]):
            scene.frame_set(reader)
            bone.rotation_quaternion = Quaternion(axis, sign * radians(55))
            bpy.context.view_layer.update()
            angle = degrees(local_rotation(bone).to_euler("XYZ")[i])
            assert abs(angle - stop) < 0.01, (bone.name, axis, angle, stop)
scene.frame_set(reader)
print(
    "Verified",
    len(skeleton),
    "weighted bones and",
    len(guides.objects),
    "muscle and tendon paths",
    f"(moon elevation {elevations[-1]:.1f}°, roll {rolls[-1]:.1f}°)",
)
