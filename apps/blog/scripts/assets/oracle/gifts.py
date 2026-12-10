"""Hand-scale votive gifts. Local Y is up, +Z faces the player."""

from math import sin, pi
from mesh import Part, pivot


def make_gifts(enamel, glow):
    quill = pivot("Quill")
    feather, inlay = Part(quill), Part(quill)

    # A bent spine carries two rows of overlapping, double-ridged feather barbs.
    def spine(t):
        return (
            -0.3 + 0.70 * t - 0.16 * sin(pi * t),
            -0.65 + 1.30 * t,
            0.12 * sin(pi * t),
        )

    feather.rod(spine(0), spine(0.21), 0.009, 0.052, "ffc66e")
    feather.rod(spine(0.17), spine(0.24), 0.065, 0.06, "795132")
    inlay.gem(spine(0.22), (0.064, 0.05, 0.064), "ffe796", 6)
    for i in range(8):
        t = 0.22 + 0.091 * i
        feather.rod(
            spine(t),
            spine(min(1, t + 0.10)),
            0.039 * (1 - 0.6 * t),
            0.026 * (1 - 0.62 * t),
            "fad590",
        )
        for side in (-1, 1):
            x, y, z = spine(t)
            # Sweep the barbs toward the tip, perpendicular to the shaft before
            # turning upward. The belly is widest halfway along the feather.
            reach = 0.09 + 0.22 * sin(pi * (t - 0.16) / 0.9)
            reach *= min(1, (1 - t) / 0.29)
            reach *= 1.08 if side < 0 else 0.81
            base = spine(min(1, t + 0.03))
            tip = spine(min(1, t + 0.125))
            outer = spine(t + 0.17 * (1 - t))
            outline = [
                (x, y, z),
                (
                    base[0] + side * reach * 0.70,
                    base[1] - side * reach * 0.39,
                    base[2] - 0.034,
                ),
                (
                    outer[0] + side * reach,
                    outer[1] - side * reach * 0.56,
                    outer[2] - 0.073,
                ),
                (
                    tip[0] + side * reach * 0.36,
                    tip[1] - side * reach * 0.20,
                    tip[2] - 0.012,
                ),
                tip,
            ]
            ridge = (
                base[0] + side * reach * 0.42,
                base[1] + 0.055 - side * reach * 0.23,
                z + 0.048,
            )
            back = (ridge[0], ridge[1], z - 0.10)
            palette = (
                ["60d7c5", "a9edcd", "459f9d", "91e5d1"]
                if side < 0
                else ["357f87", "54b9ab", "79cabc"]
            )
            for j, a in enumerate(outline):
                b = outline[(j + 1) % len(outline)]
                feather.face([a, b, ridge], palette[i % len(palette)])
                feather.face([b, a, back], "549b99")
    feather.finish(enamel)
    inlay.finish(glow, "gold")

    lyre = pivot("Kithara")
    frame, strings = Part(lyre), Part(lyre)
    # A hollow between the cast arms makes the four enamel strings legible in silhouette.
    frame.lathe(
        (0, -0.41, 0),
        [
            (-0.21, 0.12, 0.08),
            (-0.14, 0.33, 0.17),
            (0, 0.46, 0.21),
            (0.14, 0.42, 0.17),
            (0.21, 0.32, 0.12),
        ],
        "bd813e",
        12,
    )
    frame.gem((0, -0.40, 0.145), (0.35, 0.152, 0.104), "713d31", 10)
    frame.gem((0, -0.40, 0.225), (0.195, 0.106, 0.046), "dcb35f", 8)
    frame.gem((0, -0.40, 0.26), (0.081, 0.075, 0.035), "389790", 6)
    for side in (-1, 1):
        knots = [
            (side * 0.30, -0.31, 0, 0.111),
            (side * 0.42, -0.09, -0.018, 0.086),
            (side * 0.48, 0.19, -0.045, 0.061),
            (side * 0.43, 0.41, -0.02, 0.071),
            (side * 0.36, 0.51, 0.025, 0.073),
            (side * 0.32, 0.61, 0.060, 0.026),
        ]
        for a, b in zip(knots, knots[1:]):
            frame.rod(a[:3], b[:3], a[3], b[3], "edb85e", 8)
            frame.gem(b[:3], (b[3], b[3], b[3]), "ffcb73", 8)
        frame.gem((side * 0.42, 0.36, -0.01), (0.098, 0.065, 0.085), "629a83", 8)
    frame.rod((-0.44, 0.40, 0), (0.44, 0.40, 0), 0.054, 0.054, "c98d50", 8)
    frame.rod((-0.27, -0.23, 0.12), (0.27, -0.23, 0.12), 0.047, 0.047, "fae19a", 8)
    for x in (-0.232, -0.078, 0.078, 0.232):
        frame.rod((x * 0.83, -0.25, 0.14), (x, 0.435, 0.025), 0.014, 0.014, "f7dab2", 5)
        strings.gem((x, 0.447, 0.025), (0.033, 0.041, 0.037), "ffdf9b", 6)
    frame.finish(enamel)
    strings.finish(glow, "pegs")
