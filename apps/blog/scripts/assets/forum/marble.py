"""Stone reading table with gilded trim, illuminated by the two braziers."""

from studio import box, light, linear, material


def table(gold, tall):
    slab = material("Verde antico", "17212b", 0.045, 0.63, tooth=175)
    slab.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = 0.06
    n, link = slab.node_tree.nodes, slab.node_tree.links.new
    coords = n.new("ShaderNodeTexCoord")
    noise = n.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 4
    noise.inputs["Roughness"].default_value = 0.59
    noise.inputs["Detail"].default_value = 7
    noise.inputs["Distortion"].default_value = 0.24
    link(coords.outputs["Object"], noise.inputs["Vector"])
    band = n.new("ShaderNodeValToRGB")
    stops = band.color_ramp.elements
    stops[0].position = 0.29
    stops[0].color = (*linear("0c0f1a"), 1)
    stops[1].position = 0.78
    stops[1].color = (*linear("252237"), 1)
    for v, col in [
        (0.38, "162036"),
        (0.42, "22384a"),
        (0.427, "52566a"),
        (0.435, "182636"),
        (0.585, "0d1625"),
        (0.64, "354556"),
        (0.65, "151523"),
    ]:
        stops.new(v).color = (*linear(col), 1)
    link(noise.outputs["Fac"], band.inputs[0])
    link(band.outputs[0], n["Principled BSDF"].inputs["Base Color"])
    box("Reading table", (0, -2.95, 0.447), (6.4, 2.9, 0.106), slab, edge=0.012)
    for y, w in [(-1.64, 0.026), (-1.69, 0.006), (-4.25, 0.012), (-4.284, 0.004)]:
        box("Gold inlay", (0, y, 0.5001), (6.4, w, 0.001), gold)
    for z, h in [(0.49, 0.017), (0.448, 0.003), (0.427, 0.011)]:
        box("Gilt fascia", (0, -4.40, z), (6.4, 0.009, h), gold)
    for s in [-1, 1]:
        light("Lamplight", (s * (0.56 if tall else 1.08), -3.35, 0.88), "ff9849", 9, 0.27)
    light("Light from the oculus", (0, -3.3, 1.4), "89b9ed", 6, 1.8, (0, -3.7, 0.46))
