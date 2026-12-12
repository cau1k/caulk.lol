"""Solve the contact points in statue space, then key local Blender transforms."""

from math import radians, sqrt

from mathutils import Euler, Matrix, Quaternion
from skeleton import digits, limbs, mm, spine
from skin import front, up
from skin import side as across
from studio import V, key
from thinker import smooth

axis = {k: mm(p) for k, p in spine.items()}
joints = {side: {k: mm(p) for k, p in limb.items()} for side, limb in limbs.items()}

# In the scan, eyes face down the negative depth axis. Specify the moon
# relative to a level face, independent of the tilt of the seated casting.
face = Matrix((across, front, up)).transposed().to_quaternion()
moon = Euler((radians(-8), radians(4), radians(8)), "YXZ").to_quaternion() @ face.inverted()


def rotation(angles):
    return Euler(angles, "ZXY").to_quaternion()


def pivot(center, q, to):
    return Matrix.Translation(to) @ q.to_matrix().to_4x4() @ Matrix.Translation(-center)


def connect(a, b, start, end, twist=0):
    q = (b - a).rotation_difference(end - start)
    return pivot(a, Quaternion((end - start).normalized(), twist) @ q, start)


def hinge(a, b, c, start, roll=0):
    # The elbow/knee lies on the circle where two fixed-length spheres
    # intersect. Rotate the old bend plane about the new root-to-tip axis.
    reach = c - start
    direction = reach.normalized()
    across = (b - a).cross(c - a).cross(direction) * -1
    along = ((b - a).length_squared - (b - c).length_squared + reach.length_squared) / (
        2 * reach.length
    )
    radius = sqrt((b - a).length_squared - along**2)
    return start + direction * along + Quaternion(direction, roll) @ across.normalized() * radius


def trunk(turn, lift, sky):
    # Unload the hand, rotate the pelvis around the supporting hip and then
    # uncurl the back. The head can nod above this settled base during speech.
    load = smooth((lift - 0.06) / 0.85) - 0.13 * turn
    hip = joints["L"]["Femur"]
    poses = {"Pelvis": pivot(hip, rotation((0.005 * load, 0.003 * load, -0.054 * load)), hip)}
    chest = smooth((lift - 0.045) / 0.93) - 0.135 * turn
    parent = poses["Pelvis"]
    # The neck changes direction at eye contact. Ease its last fifth to
    # rest there, matching the zero starting velocity of the moon arc.
    settle = max(0, (lift - 0.8) / 0.2)
    lift += (1 - lift) * settle**2
    for name, angles in (
        ("Lumbar", (-0.018 * load, -0.016 * load, -0.019 * load)),
        ("Thorax", (-0.045 * chest, -0.031 * chest, -0.062 * chest)),
        ("Ribs", (-0.04 * chest, -0.039 * chest, -0.085 * chest)),
        ("C7", (-0.041 * lift, -0.053 * lift, -0.11 * lift + 0.05 * turn)),
        ("C4", (-0.06 * lift, -0.041 * lift, -0.16 * lift + 0.12 * turn)),
        ("Atlas", (-0.079 * lift, -0.025 * lift, -0.20 * lift + 0.18 * turn)),
        (
            "Skull",
            (
                -0.286 * lift - 0.115 * abs(turn),
                -0.019 * lift - 0.065 * turn,
                -0.34 * lift + 0.26 * turn,
            ),
        ),
    ):
        center = axis[name]
        parent = parent @ pivot(center, rotation(angles), center)
        poses[name] = parent
    if sky:
        look_up(poses, smooth(sky))
    return poses


def look_up(poses, amount):
    # Solve once in statue space. These shares are cumulative, so the head
    # inherits the lower neck's turn exactly once even on the bent spine.
    delta = moon @ poses["Skull"].to_quaternion().inverted()
    parent = poses["Ribs"]
    for name, share in (("C7", 0.12), ("C4", 0.36), ("Atlas", 0.69), ("Skull", 1)):
        turn = Quaternion().slerp(delta, share * amount)
        center = axis[name]
        parent = pivot(center, turn @ poses[name].to_quaternion(), parent @ center)
        poses[name] = parent


def leg(poses, side, load):
    p = joints[side]
    hip, knee, foot = p["Femur"], p["Tibia"], p["Foot"]
    start = poses["Pelvis"] @ hip
    # Only the unburdened knee can ease outwards. The other receives the elbow.
    bend = hinge(hip, knee, foot, start, -0.033 * load if side == "R" else 0)
    poses["Femur." + side] = connect(hip, knee, start, bend)
    poses["Tibia." + side] = connect(knee, foot, bend, foot)
    poses["Foot." + side] = Matrix.Identity(4)


def arm(poses, side, turn, lift, flex):
    p = joints[side]
    shoulder, elbow, wrist = p["Humerus"], p["Radius"], p["Wrist"]
    blade, collar = p["Scapula"], p["Clavicle"]
    ribs = poses["Ribs"]
    target = ribs @ shoulder
    open_hand = 0.23 * lift + 0.77 * smooth((lift - 0.065) / 0.93)
    if side == "R":
        # The scapula glides across the rib cage. Project the socket onto
        # the reach sphere of the fixed elbow instead of stretching the arm.
        target += V((-0.005, -0.034, -0.009)) * open_hand
        start = elbow + (target - elbow).normalized() * (shoulder - elbow).length
        bend = elbow
        q = rotation((0.29 * open_hand, -0.026 * open_hand, 0.018 * turn - 0.17 * open_hand))
        end = elbow + q @ (wrist - elbow)
        roll = -0.13 * open_hand
        palm = (0.17 * open_hand, -0.39 * open_hand, -0.24 * open_hand + 0.105 * turn)
    if side == "L":
        start = target
        bend = hinge(shoulder, elbow, wrist, start, 0.058 * open_hand)
        end = wrist
        roll = 0.054 * open_hand
        palm = (0.059 * flex, -0.086 * flex, 0.033 * flex)
    poses["Clavicle." + side] = connect(collar, shoulder, ribs @ collar, start)
    poses["Scapula." + side] = connect(shoulder, blade, start, ribs @ blade)
    poses["Humerus." + side] = connect(shoulder, elbow, start, bend, -0.055 * open_hand)
    poses["Ulna." + side] = connect(elbow, wrist, bend, end)
    poses["Radius." + side] = connect(elbow, wrist, bend, end, roll)
    hand = poses["Radius.R"] if side == "R" else Matrix.Identity(4)
    poses["Wrist." + side] = hand @ pivot(wrist, rotation(palm), wrist)
    # Nonuniform release follows the ring finger through the little finger.
    for i, (digit, path) in enumerate(digits[side].items()):
        grip = open_hand if side == "R" else flex
        degree = smooth((grip - i * 0.045) / (1 - i * 0.045))
        amount = degree * (0.05, 0.062, 0.09, 0.11, 0.135)[i]
        curl = (0, -1, 0) if side == "R" else (-0.53, 0.84, 0)
        if digit == "Thumb":
            curl = (0, 0, -1) if side == "R" else (0.6, -0.2, -0.8)
        current = poses["Wrist." + side]
        for j, ratio in enumerate((0.71, 1, 0.58)):
            center = mm(path[j])
            current = current @ pivot(center, Quaternion(curl, amount * ratio), center)
            poses[f"{digit}.{j + 1:02}." + side] = current


def act(rig, f, turn=0, lift=0, sky=0, jaw=0, flex=0):
    poses = trunk(turn, lift, sky)
    hinge_point = mm((514, -587, 1555))
    poses["Mandible"] = poses["Skull"] @ pivot(
        hinge_point, Quaternion((0.571, 0.811, -0.128), 0.113 * jaw), hinge_point
    )
    for side in ("R", "L"):
        leg(poses, side, smooth(lift) - 0.18 * turn)
        arm(poses, side, turn, lift, flex)
    for name, transform in poses.items():
        b = rig.pose.bones[name]
        rest = b.bone.matrix_local
        if b.parent:
            transform = poses[b.parent.name].inverted() @ transform
        local = rest.inverted() @ transform @ rest
        key(b, "rotation_quaternion", f, local.to_quaternion())
        if not b.bone.use_connect:
            key(b, "location", f, local.to_translation())
    # Take pressure out of the flexed upper arm as the back takes up
    # the load. Recruit the fingers last, with the opposite hand independent.
    for channel, value in {
        "Blink": smooth((lift - 0.26) / 0.16) * (1 - smooth((lift - 0.42) / 0.23)),
        "Look": smooth(lift * 1.28) + 0.15 * abs(turn),
        "Support": smooth(lift) + 0.11 * abs(turn),
        "Brace": smooth((lift - 0.085) / 0.85) + 0.12 * abs(turn),
        "Release": 1 - smooth((lift - 0.05) / 0.91),
        "Grip": flex,
        "Voice": jaw,
    }.items():
        rig[channel] = float(value)
        rig.keyframe_insert(data_path=f'["{channel}"]', frame=f)
