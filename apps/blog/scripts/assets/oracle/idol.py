"""Jupiter Tonans: an articulated, hollow bronze oracle, modelled in relief around named joints."""

import math
from mesh import Part, pivot

BRONZE, GOLD, LIGHT = "a66d36", "e6ad55", "ffdd8d"
DARK, COPPER, JADE = "253341", "526962", "72b39e"
NIGHT, SILK, PURPLE = "292246", "523665", "845888"


def feather(part, x, y, z, w, h, direction, color):
    points = [
        (x, y),
        (x + direction * w * 0.3, y + h * 0.58),
        (x + direction * w, y + h),
        (x + direction * w * 0.8, y + h * 0.35),
    ]
    part.plate(points, z, (x + direction * w * 0.48, y + h * 0.44, z + 0.045), color)


def make_head(body, metal, flame):
    head = pivot("Mask", body, (0, 1.86, 0.07))
    m = Part(head)
    m.gem((0, 0.47, -0.04), (0.60, 0.75, 0.43), DARK, 10)
    # Large shadowed eye wells, chiselled brows, divided cheeks and the long eagle nose.
    for s in (-1, 1):

        def plate(coords, z, x, y, peak, c):
            m.plate([(s * a, b) for a, b in coords], z, (s * x, y, peak), c)

        plate(
            [(0, 1.03), (0.28, 1.19), (0.58, 0.95), (0.51, 0.69), (0.12, 0.61)],
            0.25,
            0.30,
            0.92,
            0.53,
            COPPER,
        )
        plate(
            [(0.02, 0.66), (0.52, 0.90), (0.57, 0.72), (0.32, 0.58), (0.09, 0.52)],
            0.43,
            0.31,
            0.72,
            0.63,
            GOLD,
        )
        plate(
            [(0.10, 0.39), (0.52, 0.58), (0.58, 0.49), (0.41, 0.10), (0.14, -0.02)],
            0.31,
            0.38,
            0.39,
            0.54,
            JADE,
        )
        plate(
            [(0.42, 0.52), (0.61, 0.77), (0.68, 0.54), (0.57, -0.02), (0.41, -0.13)],
            0.13,
            0.57,
            0.40,
            0.42,
            BRONZE,
        )
        m.gem((s * 0.61, 0.44, 0), (0.095, 0.19, 0.11), GOLD, 6)
        # Bronze laurel sprigs spring from the temples, readable as an antique crown.
        for i in range(5):
            x = 0.49 + 0.053 * i
            y = 0.68 + 0.11 * i
            feather(
                m, s * x, y, 0.12, 0.25 - 0.025 * i, 0.34, s, GOLD if i % 2 else LIGHT
            )
            feather(m, s * (x + 0.045), y + 0.07, 0.04, 0.12, 0.35, -s, BRONZE)
    m.plate(
        [
            (-0.12, 0.69),
            (0, 0.84),
            (0.13, 0.68),
            (0.16, 0.22),
            (0, 0.14),
            (-0.14, 0.23),
        ],
        0.47,
        (0, 0.37, 0.79),
        GOLD,
    )
    m.plate(
        [(-0.27, 0.17), (0, 0.21), (0.27, 0.17), (0.13, 0.085), (-0.13, 0.085)],
        0.44,
        (0, 0.15, 0.58),
        COPPER,
    )
    for i in range(7):
        x = (i - 3) * 0.14
        y = 1.03 + 0.08 * (1 - abs(i - 3) / 3)
        m.plate(
            [
                (x - 0.092, y),
                (x - 0.065, y + 0.22),
                (x * 1.35, y + 0.47 + 0.12 * (1 - abs(i - 3) / 3)),
                (x + 0.09, y + 0.22),
                (x + 0.09, y),
            ],
            0.07,
            (x, y + 0.16, 0.28),
            GOLD if i % 2 else COPPER,
        )
    m.plate(
        [(-0.075, 0.92), (0, 1.08), (0.075, 0.92), (0, 0.78)],
        0.52,
        (0, 0.94, 0.59),
        LIGHT,
    )
    m.finish(metal)
    eyes = Part(head)
    for s in (-1, 1):
        eyes.plate(
            [
                (s * 0.105, 0.526),
                (s * 0.45, 0.658),
                (s * 0.39, 0.525),
                (s * 0.19, 0.465),
            ],
            0.475,
            (s * 0.28, 0.54, 0.52),
            "ffe77b",
        )
        eyes.plate(
            [(s * 0.17, 0.47), (s * 0.225, 0.478), (s * 0.20, 0.32)],
            0.49,
            (s * 0.20, 0.435, 0.5),
            "7ef5d9",
        )
    eyes.finish(flame, "eyes")
    jaw = pivot("Jaw", head, (0, 0.09, 0.22))
    m = Part(jaw)
    # A gapped, metal 'beard' made from nested, hinged chevrons.
    for row in range(3):
        for i in range(-2, 3):
            x = i * (0.168 - row * 0.026)
            y = -row * 0.14 + 0.07 * abs(i)
            length = 0.28 + 0.18 * (1 - abs(i) / 2) + 0.055 * row
            m.plate(
                [
                    (x - 0.115, y),
                    (x, y + 0.08),
                    (x + 0.115, y),
                    (x + 0.07, y - 0.12),
                    (x * 0.76, y - length),
                ],
                0.14 + row * 0.075,
                (x, y - 0.09, 0.31 + row * 0.09),
                [BRONZE, COPPER, GOLD][(row + abs(i)) % 3],
            )
    m.finish(metal)
    return head


def make_arm(body, metal, flame, s):
    side = "West" if s < 0 else "East"
    arm = pivot(side + "Shoulder", body, (s * 1.06, 1.35, -0.01))
    m = Part(arm)
    m.gem((0, 0, 0), (0.38, 0.32, 0.36), BRONZE)
    m.rod((s * 0.08, -0.02, 0), (s * 0.72, -0.32, 0.02), 0.20, 0.145, JADE)
    for i in range(3):
        feather(
            m,
            s * (-0.12 + 0.13 * i),
            0.04,
            0.22,
            0.40,
            0.32 + 0.05 * i,
            s,
            GOLD if i == 1 else COPPER,
        )
    m.finish(metal)
    fore = pivot(side + "Elbow", arm, (s * 0.78, -0.38, 0.02))
    m = Part(fore)
    m.gem((0, 0, 0), (0.15, 0.16, 0.18), GOLD)
    m.rod((s * 0.04, 0.07, 0), (s * 0.40, 0.58, 0.21), 0.13, 0.16, COPPER)
    m.rod((s * 0.19, 0.28, 0.10), (s * 0.37, 0.54, 0.20), 0.215, 0.195, BRONZE)
    m.rod((s * 0.33, 0.49, 0.18), (s * 0.37, 0.55, 0.20), 0.208, 0.201, LIGHT)
    m.finish(metal)
    hand = pivot(side + "Hand", fore, (s * 0.43, 0.64, 0.22))
    m = Part(hand)
    m.gem((s * 0.045, 0.09, 0.02), (0.21, 0.18, 0.12), JADE, 7)
    # Three knuckles per finger, separated by dark joints.
    for i in range(4):
        x = s * (-0.12 + i * 0.09)
        h = [0.25, 0.35, 0.32, 0.22][i]
        spread = s * (i - 1.5) * 0.075
        a = (x, 0.17, 0.055)
        b = (x + spread, 0.22 + h * 0.43, 0.09)
        c = (x + spread * 1.25, 0.19 + h, 0.17)
        d = (x + spread * 0.95, 0.16 + h, 0.28)
        m.rod(a, b, 0.065, 0.057, BRONZE, 5)
        m.rod(b, c, 0.053, 0.042, GOLD, 5)
        m.rod(c, d, 0.043, 0.012, LIGHT, 5)
    m.rod((-s * 0.12, 0.08, 0.04), (-s * 0.28, 0.13, 0.14), 0.08, 0.065, BRONZE)
    m.rod((-s * 0.28, 0.13, 0.14), (-s * 0.29, 0.28, 0.23), 0.064, 0.021, GOLD)
    m.finish(metal)
    heart = Part(hand)
    heart.gem((0, 0.11, 0.146), (0.067, 0.084, 0.024), "a4fff0", 4)
    heart.finish(flame, "seal")
    pivot(side + "Spark", hand, (0, 0.50, 0.18))


def make_idol(metal, flame):
    root = pivot("Jupiter")
    body = pivot("Breastplate", root, (0, 0.74, 0))
    m = Part(body)
    m.lathe(
        (0, 0, 0),
        [
            (-0.48, 0.28, 0.24),
            (-0.26, 0.59, 0.36),
            (0.18, 0.72, 0.40),
            (0.75, 0.78, 0.44),
            (1.28, 1.09, 0.45),
            (1.52, 0.91, 0.35),
            (1.65, 0.38, 0.22),
        ],
        DARK,
        10,
    )
    for s in (-1, 1):

        def plate(coords, z, x, y, peak, c):
            m.plate([(s * a, b) for a, b in coords], z, (s * x, y, peak), c)

        plate(
            [
                (0.03, 1.42),
                (0.55, 1.55),
                (1.03, 1.32),
                (0.82, 1.00),
                (0.22, 0.76),
                (0.04, 0.88),
            ],
            0.26,
            0.52,
            1.21,
            0.57,
            JADE,
        )
        for i in range(3):
            y = 0.72 - i * 0.22
            plate(
                [(0.12, y), (0.78, y + 0.21), (0.71, y - 0.02), (0.28, y - 0.19)],
                0.24,
                0.45,
                y,
                0.45,
                COPPER if i % 2 else BRONZE,
            )
        plate(
            [
                (0.02, 1.56),
                (0.30, 1.73),
                (1.06, 1.49),
                (0.96, 1.37),
                (0.36, 1.48),
                (0.04, 1.35),
            ],
            0.30,
            0.59,
            1.57,
            0.49,
            GOLD,
        )
    for i in range(3):
        m.lathe(
            (0, 1.64 + i * 0.10, 0.03),
            [(0, 0.25, 0.22), (0.052, 0.24, 0.22)],
            GOLD if i != 1 else JADE,
        )
    m.lathe((0, -0.13, 0), [(-0.09, 0.66, 0.42), (0.08, 0.68, 0.43)], GOLD, 10)
    m.plate(
        [(-0.2, -0.10), (0, 0.13), (0.2, -0.10), (0, -0.34)],
        0.43,
        (0, -0.10, 0.60),
        BRONZE,
    )
    m.finish(metal)
    seal = Part(body)
    seal.plate(
        [
            (-0.12, 1.28),
            (0.12, 1.35),
            (0.015, 1.13),
            (0.11, 1.15),
            (-0.09, 0.90),
            (-0.02, 1.10),
            (-0.12, 1.09),
        ],
        0.52,
        (0, 1.14, 0.56),
        "ffdb73",
    )
    seal.finish(flame, "fulmen")
    make_head(body, metal, flame)
    for s in (-1, 1):
        make_arm(body, metal, flame, s)
        cloth = pivot(
            "Mantle" + ("West" if s < 0 else "East"), body, (s * 0.75, 1.29, -0.28)
        )
        m = Part(cloth)
        for i in range(5):
            x = s * (i * 0.145 - 0.14)
            y = 0.08 - 0.04 * i
            m.plate(
                [
                    (x - s * 0.14, y),
                    (x + s * 0.14, y),
                    (x + s * (0.24 + i * 0.13), -0.91),
                    (x + s * (0.43 + i * 0.19), -1.73 - (i % 3) * 0.22),
                    (x + s * 0.04, -1.39),
                ],
                -0.12 - i * 0.016,
                (x + s * 0.16, -0.62, 0.05),
                [NIGHT, SILK, PURPLE, SILK, NIGHT][i],
            )
        m.finish(metal)
    skirt = Part(body)
    for i in range(-3, 4):
        x = i * 0.16
        skirt.plate(
            [
                (x - 0.12, -0.23),
                (x + 0.12, -0.23),
                (x * 1.35 + 0.13, -0.83),
                (x * 1.4, -1.12 + 0.08 * abs(i)),
                (x * 1.35 - 0.12, -0.82),
            ],
            0.24,
            (x, -0.63, 0.41),
            SILK if i % 2 else BRONZE,
        )
    skirt.finish(metal)
