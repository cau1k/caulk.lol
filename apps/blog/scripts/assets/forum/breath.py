"""Independent actions for the ribs, pinned wool and the free folds."""

from math import cos, sin, tau

import bpy
from studio import V, key, scene
from thinker import smooth

# A single file contains the existing three glances, a full rib excursion,
# and a periodic wind action. The player chooses each breath's actual timing.
inhale, peak, wind, count = 61, 78, 79, 42


def expand(p):
    # The upper arm rolls back with the clavicle. Pin the supporting forearm,
    # jaw and the elbow on the knee. Displace in object space, before projection.
    rise = smooth((p.z - 1.19) / 0.32)
    collar = smooth((0.306 - p.x) / 0.188)
    side = smooth((0.22 - p.y) / 0.65)
    return V((-0.014, -0.022 * side, 0.025)) * rise * collar


def swell(p, order, quarter):
    # Waves travel down a hanging fold. Keep the weight at the clasp and
    # the table, and let a much smaller, faster ripple disturb the gold edge.
    t = 1.25 - p.z
    free = smooth(t / 0.265) * smooth((p.z - 0.53) / 0.235)
    along = p.y + 0.45 * p.x
    phase = quarter + t * (4.8 + order * 2.1) + 3.6 * along
    if order == 1:
        return V((-0.022 * sin(phase), -0.02 * cos(phase), 0.006 * cos(phase))) * free
    phase += 12 * along + 1.8 * sin(7 * p.x)
    return V((0.005 * cos(phase), 0.009 * sin(phase), 0.004 * sin(phase))) * free


def displace(part, name, field):
    if not part.data.shape_keys:
        part.shape_key_add(name="Rest")
    pose = part.shape_key_add(name=name, from_mix=False)
    for v in pose.data:
        v.co += field(v.co)
    return pose


def rig(root):
    neck = bpy.data.objects["Nape"]
    key(neck, "rotation_euler", inhale, (0, 0, 0))
    for part in root.children:
        if part.type not in ("MESH", "CURVE"):
            continue
        if part.name.startswith(("Fibula", "Filigree")):
            # Treat the brooch as one rigid pin carried by the fabric.
            base = part.location.copy()
            for f, value in [(inhale, 0), (peak, 1), (wind, 0)]:
                key(
                    part, "location", f, base + expand(V((0.062, -0.68, 1.539))) * value
                )
            continue
        stone = part.name.startswith("Senator")
        if stone:
            for pose in list(part.data.shape_keys.key_blocks)[1:]:
                key(pose, "value", inhale, 0)
        ribs = displace(part, "Inspiration", expand)
        for f in (inhale, peak, wind):
            key(ribs, "value", f, float(f == peak))
        if stone:
            continue
        # A pair of quadrature shape keys per frequency keeps the trim on
        # the same travelling crests as the wool, including at the loop seam.
        for order in [1, 3]:
            for q in range(2):
                pose = displace(
                    part,
                    f"West wind {order}.{q}",
                    lambda p, order=order, q=q: swell(p, order, q * tau / 4),
                )
                pose.slider_min = -1
                key(pose, "value", peak, 0)
                for i in range(count + 1):
                    phase = -i * order * tau / count
                    key(pose, "value", wind + i, sin(phase) if q else cos(phase))
    for name, frame in [
        ("Look west", 1),
        ("Rest", 21),
        ("Look east", 41),
        ("Look up", 60),
        ("Breathe in", inhale),
        ("Full breath", peak),
        ("Zephyr", wind),
    ]:
        scene.timeline_markers.new(name, frame=frame)
    scene.frame_end = wind + count - 1
