"""Blender NLA tracks for Jupiter. Source meshes are already in glTF's Y-up space."""

from math import cos, sin, tau

import bpy
from mesh import pivot


def performance():
    scene = bpy.context.scene
    scene.frame_start, scene.frame_end = 1, 145
    scene.render.fps = 24

    # Six seconds. A slow scan of the horizon against a faster breath cycle.
    track("Mask", lambda a: (0.09 * sin(2 * a), 0.28 * sin(a), 0.071 * sin(a)))
    track("Breastplate", lambda a: (0.02 * sin(a), 0, 0.037 * sin(2 * a)))
    for index, side in enumerate(["West", "East"]):
        arm(side, index)
    invoke("Mask", (-0.24, 0, 0), 1)
    scene.frame_set(1)


def arm(side, index):
    s = -1 if index == 0 else 1
    lead = 2.28 * index
    track(
        side + "Shoulder",
        lambda a: (
            -0.12 + 0.17 * sin(2 * a + lead),
            -s * 0.16 * cos(a + index),
            s * 0.22 * sin(2 * a + lead),
        ),
    )
    track(
        side + "Elbow",
        lambda a: (
            -0.12 + 0.23 * sin(a + index),
            s * 0.23 * sin(a + index),
            s * (0.17 + 0.31 * sin(2 * a + index + 0.6)),
        ),
    )
    track(
        side + "Hand",
        lambda a: (
            0.21 * sin(2 * a + index),
            s * 0.28 * cos(a + index),
            s * 0.21 * sin(2 * a + lead),
        ),
    )
    track(
        "Mantle" + side,
        lambda a: (
            0.13 * sin(2 * a + index),
            s * 0.17 * sin(a + index),
            s * (0.09 + 0.13 * sin(2 * a + lead)),
        ),
    )
    # First stroke in the shoulder, second stroke in the palm. The
    # mantle keeps moving for another four frames after the hand stops.
    invoke(side + "Shoulder", (-0.05, 0, s * 0.46), 0)
    invoke(side + "Elbow", (-0.03, 0, s * 0.37), 1)
    invoke(side + "Hand", (0, -s * 0.14, -s * 0.31), 2)
    invoke("Mantle" + side, (0.12, 0, s * 0.23), 6)


def track(joint, pose):
    animate(joint, "Vigil", [(1 + i * 6, pose(tau * i / 24)) for i in range(25)])


def invoke(joint, turn, delay):
    beats = [
        (1, 0),
        (3 + delay, -0.12),
        (8 + delay, 1),
        (12 + delay, 0.81),
        (19 + delay, -0.12),
        (26 + delay, 0.032),
        (33, 0),
    ]
    animate(joint, "Invoke", [(f, tuple(v * amount for v in turn)) for f, amount in beats])


def animate(name, clip, poses):
    # Keep the original joint free for procedural gaze, aiming and audio.
    bone = bpy.data.objects[name]
    layer = pivot(clip + name, bone.parent, bone.location.copy())
    bone.parent = layer
    bone.location = (0, 0, 0)
    for frame, rotation in poses:
        layer.rotation_euler = rotation
        layer.keyframe_insert(data_path="rotation_euler", frame=frame)
    data = layer.animation_data
    action = data.action
    data.action = None
    nla = data.nla_tracks.new()
    nla.name = clip
    nla.strips.new(clip, 1, action)
