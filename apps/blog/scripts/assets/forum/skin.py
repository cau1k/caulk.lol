"""Bind the connected scan with continuous weight fields in rest space."""

import numpy as np
from skeleton import digits, limbs

# Local coordinates shared with the lip profiles and eyelid correctives.
origin = np.array((0.559, -0.643, 1.399))
side = np.array((0.57, 0.81, -0.128))
side /= np.linalg.norm(side)
front = np.cross((0.6, -0.32, 0.74), side)
front /= np.linalg.norm(front)
up = np.cross(side, front)


def ease(x, start, end):
    t = np.clip((x - start) / (end - start), 0, 1)
    return t * t * (3 - 2 * t)


def segment(points, a, b):
    start = np.array(a) * 0.001
    span = np.array(b) * 0.001 - start
    t = ((points - start) @ span) / (span @ span)
    offset = points - start - np.clip(t, 0, 1)[:, None] * span
    return np.sum(offset**2, axis=1), t


def distal(p, side, amount, weights):
    # Blend across adjacent fingers. Splitting the cast webs into hard
    # territories would pull the marble into spikes between the knuckles.
    q = limbs[side]
    d, t = segment(p, q["Wrist"], q["Palm"])
    fields = {"Wrist." + side: np.exp(-d / 0.0026) * (1 - ease(t, 0.34, 1.28)) * 3}
    for name, path in digits[side].items():
        for i, (a, b) in enumerate(zip(path, path[1:])):
            d, t = segment(p, a, b)
            fields[f"{name}.{i + 1:02}." + side] = np.exp(-d / 0.00088)
    total = sum(fields.values())
    for name, field in fields.items():
        weights[name] = amount * field / np.maximum(total, 1e-30)


def limbs_at_rest(p, palm):
    x, y, z = p.T
    weights = {}
    # The supports intersect the thighs, forearms overlap both biceps and
    # the chin. Isolate the released hand by topology before spatial masks.
    hanging = (
        ease(x, 0.465, 0.515) * ease(y, -0.47, -0.57) * ease(z, 0.64, 0.705) * ease(z, 1, 0.89)
    )
    distal(p, "L", hanging, weights)
    wrist = palm * ease(z, 1.205, 1.295)
    distal(p, "R", wrist, weights)
    forearm = (1 - wrist) * np.where(
        palm, 1, ease(z, 1.045, 1.18) * ease(x, 0.41, 0.55) * ease(-y, 0.36, 0.535) * (z < 1.195)
    )
    roll = ease(z, 1.05, 1.28)
    weights["Radius.R"] = forearm * roll
    weights["Ulna.R"] = forearm * (1 - roll)

    head = (
        (1 - wrist - forearm)
        * ease(x, 0.29, 0.44)
        * ease(-y, 0.295 + 0.08 * ease(z, 1.532, 1.402), 0.45)
        * ease(z, 1.347, 1.41)
    )
    skull = ease(x, 0.344, 0.434) * ease(-y, 0.314, 0.51)
    weights["Skull"] = head * skull
    cervical = head * (1 - skull)
    weights["Atlas"] = cervical * ease(x, 0.375, 0.47)
    weights["C4"] = cervical * (1 - ease(x, 0.375, 0.47))

    # The far arm remains in contact with the second thigh. At the shoulder
    # let the scapula carry the deltoid, then transfer to the humerus.
    remaining = np.maximum(0, 1 - sum(weights.values()))
    far = (
        remaining
        * ease(x, 0.325, 0.507)
        * ease(y, -0.45, -0.3)
        * ease(z, 0.83, 1.02)
        * ease(z, 1.592, 1.429)
    )
    far = np.maximum(
        far, remaining * ease(x, 0.49, 0.63) * ease(z, 0.87, 0.98) * ease(z, 1.15, 1.04)
    )
    far_roll = ease(-y, 0.26, 0.49)
    elbow = ease(z, 1.154, 1.027)
    weights["Radius.L"] = far * elbow * far_roll
    weights["Ulna.L"] = far * elbow * (1 - far_roll)
    weights["Humerus.L"] = far * (1 - elbow) * ease(z, 1.51, 1.319)
    weights["Scapula.L"] = far * (1 - elbow) * ease(z, 1.319, 1.51)
    near = (
        (remaining - far)
        * ease(-y, 0.392, 0.57)
        * ease(x, 0.035, 0.165)
        * ease(x, 0.55, 0.4)
        * ease(z, 0.96, 1.095)
        * ease(z, 1.614, 1.49)
    )
    weights["Humerus.R"] = near * ease(z, 1.47, 1.237)
    weights["Scapula.R"] = near * ease(z, 1.237, 1.47)

    torso = np.maximum(0, remaining - near - far)
    neck = torso * ease(z, 1.42, 1.58) * ease(x, 0.183, 0.337)
    weights["C7"] = neck
    collar = (torso - neck) * ease(z, 1.318, 1.52) * ease(x, 0.04, 0.3)
    weights["Clavicle.R"] = collar * ease(-y, 0.29, 0.48)
    weights["Clavicle.L"] = collar * ease(-y, 0.48, 0.29)
    torso -= neck + collar
    for bone, start, end in [
        ("Ribs", 1.27, 1.48),
        ("Thorax", 1.142, 1.308),
        ("Lumbar", 0.966, 1.132),
    ]:
        weights[bone] = torso * ease(z, start, end)
        torso -= weights[bone]

    # The scan includes the pedestal. Keep it in the seat group and use
    # normalized distance to separate the overlapping shin and thigh pairs.
    fields = {}
    for leg, q in limbs.items():
        for name, child, radius in [
            ("Femur", "Tibia", 0.16),
            ("Tibia", "Foot", 0.113),
            ("Foot", "Toes", 0.086),
            ("Toes", "Tip", 0.054),
        ]:
            d, t = segment(p, q[name], q[child])
            fields[name + "." + leg] = np.exp(-d / (radius**2 * 0.4))
    seat = ease(z, 0.747 + 0.18 * y, 0.838 + 0.18 * y)
    leg = np.maximum(seat * ease(z, 1.075, 0.91), ease(-y, 0.156, 0.42) * ease(z, 1.058, 0.895))
    leg = np.maximum(leg, ease(x, 0.128, 0.25) * ease(z, 0.74, 0.42))
    leg *= ease(sum(fields.values()), 0.002, 0.055)
    for name, field in fields.items():
        weights[name] = torso * leg * field / np.maximum(sum(fields.values()), 1e-30)
    weights["Pelvis"] = torso * (1 - leg) * seat
    weights["Seat"] = torso * (1 - leg) * (1 - seat)
    return weights


def jaw_profile(p):
    # Positive depth runs into the casting. Release the throat behind
    # the chin so opening the jaw cannot stretch the base of the neck.
    u, h, d = ((p - origin) @ np.stack((side, up, front)).T).T
    return (
        ease(h, 0.083, -0.002)
        * ease(h, -0.096, -0.046)
        * ease(d, 0.138, 0.026)
        * ease(abs(u), 0.135, 0.058)
    )


def bind_skin(stone, palm):
    verts = stone.data.vertices
    p = np.array([tuple(v.co) for v in verts])
    weights = limbs_at_rest(p, np.array([v.index in palm for v in verts]))
    # Diffuse narrow mask edges along the casting, never across empty
    # space between the chin and the newly separated knuckles.
    links = np.array([tuple(e.vertices) for e in stone.data.edges])
    a, b = np.concatenate((links, links[:, ::-1])).T
    count = np.maximum(1, np.bincount(a, minlength=len(verts)))
    neck = np.clip(6 * (weights["C7"] + weights["C4"] + weights["Atlas"]), 0, 1)
    for _ in range(6):
        neck = 0.5 * neck + 0.5 * np.bincount(a, neck[b], minlength=len(verts)) / count
    for name, w in weights.items():
        for _ in range(2):
            w = 0.51 * w + 0.49 * np.bincount(a, w[b], minlength=len(verts)) / count
        # The large turn needs a broader blend at the nape. Keep the extra
        # smoothing local so the jawline and fingers remain articulated.
        if np.any(w * neck):
            soft = w
            for _ in range(20):
                soft = 0.39 * soft + 0.61 * np.bincount(a, soft[b], minlength=len(verts)) / count
            w = w + neck * (soft - w)
        weights[name] = np.where(w > 0.001, w, 0)
    # Split the jaw only after blending the neck. Otherwise the same
    # smoothing that softens the nape spreads speech into the throat.
    weights["Mandible"] = weights["Skull"] * jaw_profile(p)
    weights["Skull"] -= weights["Mandible"]
    total = sum(weights.values())
    assert total.min() > 0.98
    for name, w in weights.items():
        group = stone.vertex_groups.new(name=name)
        for i in np.flatnonzero(w):
            group.add([int(i)], float(w[i] / total[i]), "REPLACE")
    return p, weights
