"""Joint centres measured in millimetres on the registered, seated casting."""

from math import radians

import bpy
from studio import V, obj


def mm(point):
    return V(point) * 0.001


# Local XYZ travel in degrees from the folded rest pose. Each bone's Y
# follows its own shaft, so the ranges differ even for adjacent joints.
neck_limits = {
    "C7": ((-2, 9), (-3, 3), (-6, 4)),
    "C4": ((-2, 11), (-3, 3), (-11, 8)),
    "Atlas": ((-7, 12), (-7, 5), (-10, 10)),
    "Skull": ((-13, 2), (-24, 15), (-2, 20)),
}


def constrain_neck(rig):
    for name, limits in neck_limits.items():
        joint = rig.pose.bones[name]
        joint.lock_scale = (True, True, True)
        limit = joint.constraints.new("LIMIT_ROTATION")
        limit.name = "Cervical travel"
        limit.owner_space = "LOCAL"
        limit.euler_order = "XYZ"
        limit.use_transform_limit = True
        for axis, (low, high) in zip("xyz", limits):
            setattr(limit, "use_limit_" + axis, True)
            setattr(limit, "min_" + axis, radians(low))
            setattr(limit, "max_" + axis, radians(high))


# The right arm crosses to the left knee. Names follow the actor's sides.
spine = {
    "Pelvis": (-120, -57, 906),
    "Lumbar": (-72, -137, 1040),
    "Thorax": (100, -298, 1230),
    "Ribs": (210, -376, 1400),
    "C7": (330, -441, 1569),
    "C4": (394, -495, 1586),
    "Atlas": (469, -564, 1583),
    "Skull": (495, -582, 1593),
    "Crown": (547, -603, 1757),
}
limbs = {
    "R": {
        "Clavicle": (350, -455, 1494),
        "Scapula": (96, -375, 1458),
        "Humerus": (190, -550, 1445),
        "Radius": (438, -470, 984),
        "Wrist": (614, -612, 1278),
        "Palm": (505, -590, 1361),
        "Femur": (-155, -189, 890),
        "Tibia": (182, -752, 778),
        "Foot": (3, -337, 270),
        "Toes": (104, -397, 101),
        "Tip": (188, -400, 67),
    },
    "L": {
        "Clavicle": (364, -435, 1495),
        "Scapula": (314, -111, 1460),
        "Humerus": (481, -163, 1466),
        "Radius": (576, -247, 1087),
        "Wrist": (632, -545, 938),
        "Palm": (615, -626, 813),
        "Femur": (-74, 70, 914),
        "Tibia": (487, -418, 873),
        "Foot": (238, -129, 303),
        "Toes": (271, -224, 176),
        "Tip": (316, -301, 145),
    },
}
# Each path starts at the knuckle and ends at the fingertip. The thumb
# starts at the saddle joint. The cast webbing requires shared skin weights.
digits = {
    "R": {
        "Thumb": [(562, -661, 1326), (496, -666, 1330), (442, -642, 1341), (394, -632, 1348)],
        "Index": [(509, -629, 1389), (450, -624, 1385), (403, -613, 1378), (364, -602, 1376)],
        "Middle": [(494, -579, 1365), (454, -557, 1344), (428, -551, 1327), (390, -554, 1316)],
        "Ring": [(515, -553, 1368), (487, -537, 1349), (451, -531, 1331), (410, -525, 1320)],
        "Little": [(549, -531, 1365), (515, -514, 1350), (489, -510, 1340), (457, -516, 1336)],
    },
    "L": {
        "Thumb": [(578, -595, 876), (538, -652, 831), (519, -673, 798), (498, -690, 768)],
        "Index": [(593, -693, 813), (574, -726, 750), (551, -699, 718), (514, -665, 698)],
        "Middle": [(618, -664, 811), (603, -684, 749), (574, -666, 703), (530, -622, 670)],
        "Ring": [(639, -630, 813), (630, -646, 746), (596, -632, 706), (547, -596, 698)],
        "Little": [(662, -599, 812), (649, -620, 740), (630, -619, 714), (601, -600, 700)],
    },
}


def skeleton(root):
    data = bpy.data.armatures.new("Philosopher")
    rig = obj("Orator", data, (0, 0, 0), root)
    rig.show_in_front = True
    data.display_type = "OCTAHEDRAL"
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")

    def bone(name, start, end, parent, group):
        b = data.edit_bones.new(name)
        b.head, b.tail, b.parent = mm(start), mm(end), parent
        (data.collections.get(group) or data.collections.new(group)).assign(b)
        return b

    def chain(path, parent, group, suffix=""):
        points = list(path.items())
        for (name, a), (_, b) in zip(points, points[1:]):
            parent = bone(name + suffix, a, b, parent, group)
        return parent

    bone("Seat", (0, 0, 0), (0, 0, 440), None, "Support")
    skull = chain(spine, None, "Spine")
    for name in neck_limits:
        data.edit_bones[name].use_connect = True
    bone("Mandible", (514, -587, 1555), (540, -623, 1410), skull, "Face")
    for side, points in limbs.items():
        group = "Arm." + side
        chest, pelvis = data.edit_bones["Ribs"], data.edit_bones["Pelvis"]
        clavicle = bone("Clavicle." + side, points["Clavicle"], points["Humerus"], chest, group)
        blade = bone("Scapula." + side, points["Scapula"], points["Humerus"], clavicle, group)
        wrist = chain(
            {k: points[k] for k in ("Humerus", "Radius", "Wrist", "Palm")},
            blade,
            group,
            "." + side,
        )
        # Separate axial forearm roll from elbow flexion.
        bone("Ulna." + side, points["Radius"], points["Wrist"], wrist.parent.parent, group)
        chain(
            {k: points[k] for k in ("Femur", "Tibia", "Foot", "Toes", "Tip")},
            pelvis,
            "Leg." + side,
            "." + side,
        )
        for name, path in digits[side].items():
            chain(
                {f"{name}.{i + 1:02}": v for i, v in enumerate(path)},
                wrist,
                "Hand." + side,
                "." + side,
            )
    bpy.ops.object.mode_set(mode="OBJECT")
    constrain_neck(rig)
    return rig
