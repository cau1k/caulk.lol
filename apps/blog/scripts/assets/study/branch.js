// Baku Psychoscript. Draw a foreground olive tree in an orthographic plate.
// The crown is mapped in 800 × 560 image units, with positive Z toward the lens.
const { PI, sin, cos, abs, atan2 } = Math;
let seed = 773;
function rand(lo, hi) {
  seed = (48271 * seed) % 2147483647;
  return lo + ((hi - lo) * seed) / 2147483647;
}

await ba.session.reset({ width: 800, height: 560, fps: 25 });
const scene = C.scene;
scene.render.engine = "CYCLES";
scene.cycles.samples = 48;
scene.cycles.use_denoising = false;
scene.cycles.use_adaptive_sampling = false;
scene.cycles.max_bounces = 0;
scene.render.film_transparent = true;
scene.render.image_settings.file_format = "PNG";
scene.render.image_settings.color_mode = "RGBA";
scene.render.dither_intensity = 0;
scene.view_settings.view_transform = "Standard";

function attach(name, data) {
  const obj = D.objects.new(name, data);
  scene.collection.objects.link(obj);
  return obj;
}
const camera = attach("Along the Via Appia", D.cameras.new("Crown"));
camera.location = [400, -280, 500];
camera.data.type = "ORTHO";
camera.data.ortho_scale = 800;
camera.data.clip_end = 1400;
scene.camera = camera;

// Printed colors are assigned per facet to retain a fine copperplate edge
// even on a small screen. The outer edge faces the sun in the upper left.
const tones = [
  "060606",
  "0d0c0a",
  "16120e",
  "211a12",
  "322418",
  "4b3020",
  "6e4125",
  "96512b",
  "bd662f",
  "dc8840",
  "daaa72",
  "ffdfa0",
];
const vertices = [],
  faces = [],
  colors = [];
function point(x, y, z) {
  vertices.push([x, -y, z]);
  return vertices.length - 1;
}
function quad(a, b, c, d, tone) {
  faces.push([a, b, c, d]);
  colors.push(tone);
}

// Interpolating the branch through the actual fork points prevents gaps
// where the stems meet the larger limbs.
function curve(points) {
  const line = [points[0]];
  for (let k = 0; k < points.length - 1; k++) {
    const a = points[Math.max(0, k - 1)],
      b = points[k],
      c = points[k + 1],
      d = points[Math.min(points.length - 1, k + 2)];
    for (let f = 1; f <= 5; f++) {
      const u = f / 5;
      line.push(
        b.map(
          (v, i) =>
            v +
            0.5 *
              u *
              (c[i] -
                a[i] +
                u * (2 * a[i] - 5 * v + 4 * c[i] - d[i] + u * (3 * v - 3 * c[i] + d[i] - a[i]))),
        ),
      );
    }
  }
  return line;
}

function tube(points) {
  const path = curve(points);
  const facets = 24;
  const phase = rand(0.1, 0.3);
  for (let i = 0; i < path.length; i++) {
    const [x, y, z, r] = path[i];
    const a = path[Math.max(0, i - 1)],
      b = path[Math.min(path.length - 1, i + 1)];
    const angle = atan2(b[1] - a[1], b[0] - a[0]) + PI / 2;
    for (let f = 0; f < facets; f++) {
      const roll = (2 * PI * f) / facets + phase + 0.24 * sin(i * 0.45);
      const w = r * cos(roll) * (1 + 0.065 * sin(f * 3 + i * 0.36));
      const v = point(x + cos(angle) * w, y + sin(angle) * w, z + r * sin(roll));
      if (!i) continue;
      const next = f === 0 ? v + facets - 1 : v - 1;
      const exposure = -(cos(angle) * 0.61 + sin(angle) * 0.8) * cos(roll - PI / facets);
      const lit = exposure > 0.22;
      const value =
        lit && abs(sin(roll - PI / facets)) < 0.34
          ? 7
          : lit && f % 3 === 0
            ? 4
            : lit
              ? 2
              : f % 3 === 0
                ? 1
                : 0;
      quad(next - facets, v - facets, v, next, value);
    }
  }
}

// Each blade has a cupped cross-section, a gently raised midrib and a
// rotating surface normal. Tips and stalks are deliberately asymmetric.
function blade([x, y, z], heading, size, side) {
  const length = size * rand(0.78, 1.26);
  const bend = rand(-0.52, 0.55),
    twist = rand(-1.15, 1.15);
  const roll = rand(-0.48, 0.62);
  const breadth = length * rand(0.077, 0.136);
  const depth = rand(-0.41, 0.55);
  const lit = rand(0, 1);
  const base = rand(0, 1) < 0.38 ? 0 : 1;
  const ribs = [-1, -0.9, -0.68, -0.46, -0.28, -0.055, 0.015, 0.19, 0.49, 0.72, 0.91, 1];
  const steps = 19;
  const origin = vertices.length;
  let px = x,
    py = y,
    pz = z;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const angle = heading + bend * (u - 0.45) * 2.4 + side * 0.16 * sin(PI * u);
    const bank = roll + twist * (u - 0.45) * 1.9;
    const reach = 0.87 + 0.13 * cos(depth * PI);
    if (i) {
      px += (length / steps) * cos(angle) * reach;
      py += (length / steps) * sin(angle) * reach;
      pz += (length / steps) * (depth + 0.3 * sin(PI * u));
    }
    const radius = 0.18 + breadth * Math.pow(sin(PI * u), 0.93) * (1.08 - u * 0.2);
    const sun = sin(angle) * 0.62 - cos(angle) * 0.78;
    const warmth = Math.min(1, abs(sun) * 0.75 + lit * 0.64);
    for (let j = 0; j < ribs.length; j++) {
      const v = ribs[j];
      const w = radius * (v * cos(bank) + abs(v) * 0.23 * sin(bank));
      const height = radius * (v * sin(bank) - abs(v) * 0.23);
      const id = point(px - sin(angle) * w, py + cos(angle) * w, pz + height);
      if (!j || !i) continue;
      const outside = j === 1 || j === ribs.length - 1;
      const inward = v > 0 === sun > 0;
      const rim = warmth > 0.88 ? 9 : warmth > 0.66 ? 8 : warmth > 0.48 ? 6 : 4;
      let tone = base;
      if (outside && inward) tone = lit > 0.74 && i >= 12 ? 11 : rim;
      else if (outside) tone = lit > 0.7 ? 4 : 2;
      else if (j === 6) tone = i < 12 && lit > 0.5 ? 5 : 3;
      else if (inward) tone = base + 1 + (j % 2 === 0 && lit > 0.57 ? 1 : 0);
      if (i <= 2) tone = base;
      if (i >= 17 && lit > 0.9 && inward) tone = 10;
      quad(id - ribs.length - 1, id - ribs.length, id, id - 1, tone);
    }
  }
  // Delicate engraved veins on the sun-facing side of the blade.
  if (lit < 0.38) return;
  const hi = sin(heading) * 0.62 - cos(heading) * 0.78 > 0;
  for (let k = 3; k < 14; k++) {
    const root = origin + k * ribs.length + (hi ? 6 : 5);
    const tip = origin + (k + 3) * ribs.length + (hi ? 10 : 1);
    const a = vertices[root],
      b = vertices[tip];
    const height = lit > 0.84 ? 0.76 : 0.46;
    const line = (v, h) => point(v[0] + h * cos(heading), -v[1] + h * sin(heading), v[2] + 0.65);
    quad(line(a, 0), line(a, height), line(b, height * 0.18), line(b, 0), lit > 0.75 ? 7 : 5);
  }
}

function twig(origin, angle, span, length, levels, slope = 0) {
  const line = [origin];
  for (let i = 1; i <= levels; i++) {
    const [x, y, z] = line.at(-1);
    angle += slope / levels + rand(-0.16, 0.16);
    const distance = (span / levels) * rand(0.83, 1.08);
    const joint = [
      x + cos(angle) * distance,
      y + sin(angle) * distance,
      z + rand(-4, 7),
      2.8 * (1 - i / levels) + 0.55,
    ];
    line.push(joint);
    for (const side of [-1, 1]) {
      if (rand(0, 1) < 0.14 && i !== levels) continue;
      const tilt = rand(0.39, 1.24) * side;
      blade(joint, angle + tilt, length * (1.08 - (i * 0.24) / levels), side);
    }
  }
  blade(line.at(-1), angle, length * 0.94, 1);
  tube(line);
}

// Tapered scaffold, measured from the lower right crop. Forks feed into
// irregular young shoots, with a separate plane of receding leaves at right.
const trunk = [
  [874, 614, 0, 42],
  [788, 526, 1, 35],
  [712, 477, 9, 27],
  [657, 417, 10, 22],
  [586, 383, 12, 19],
  [519, 363, 14, 15],
  [464, 324, 17, 11],
  [401, 293, 16, 8],
  [343, 276, 19, 6],
  [293, 271, 20, 4],
  [239, 250, 20, 2.6],
];
const high = [
  trunk[4],
  [563, 332, 16, 11],
  [525, 270, 20, 7],
  [519, 233, 24, 5],
  [486, 192, 29, 3.2],
  [457, 159, 32, 2.6],
];
const low = [
  trunk[5],
  [465, 381, -2, 9],
  [409, 382, -9, 6],
  [359, 407, -14, 5],
  [304, 418, -16, 2.5],
];
const rear = [
  trunk[2],
  [688, 405, -13, 14],
  [673, 349, -22, 9],
  [686, 282, -26, 7],
  [675, 223, -34, 5],
  [654, 181, -37, 3],
];
const near = [
  trunk[1],
  [701, 500, 35, 15],
  [636, 480, 42, 9],
  [593, 482, 50, 7],
  [532, 462, 53, 4],
];
const edge = [trunk[1], [794, 453, 40, 13], [767, 404, 37, 10], [762, 350, 26, 5]];
for (const path of [trunk, high, low, rear, near, edge]) tube(path);
twig(trunk[10], -3.03, 119, 86, 4, -0.23);
twig(trunk[9], 2.37, 92, 88, 3, 0.36);
twig(trunk[8], -2.4, 120, 83, 4, -0.12);
twig(trunk[7], 2.96, 81, 76, 2, -0.39);
twig(trunk[6], -2.01, 83, 90, 3, -0.5);
twig(high[5], -2.16, 103, 70, 3, -0.19);
twig(high[4], -2.94, 99, 87, 3, 0.25);
twig(high[3], -1.4, 85, 78, 3, -0.34);
twig(high[2], -2.67, 61, 69, 2);
twig(low[4], 2.75, 121, 88, 4, 0.18);
twig(low[3], -2.78, 94, 69, 3, -0.14);
twig(low[2], 2.28, 106, 83, 3, -0.3);
twig(rear[5], -1.94, 84, 65, 3, 0.11);
twig(rear[4], -1.15, 111, 75, 3, -0.11);
twig(rear[3], -2.58, 86, 73, 3, 0.41);
twig(rear[2], -1.21, 102, 88, 3);
twig(rear[1], -2.23, 91, 85, 3);
twig(near[4], 2.91, 76, 115, 3, -0.31);
twig(near[3], 2.21, 53, 103, 2, 0.4);
twig(near[2], -2.35, 88, 102, 3, 0.38);
twig(edge[3], -1.44, 107, 86, 3);
twig(edge[2], -2.22, 82, 106, 3, -0.16);
twig(edge[1], -1.19, 86, 78, 3);

function olive(joint, dx, dy, angle, r) {
  const x = joint[0] + dx,
    y = joint[1] + dy,
    z = joint[2] + 8;
  tube([
    [...joint.slice(0, 3), 1.6],
    [x + sin(angle) * r, y - cos(angle) * r, z, 1.0],
  ]);
  const sides = 24;
  for (let i = 0; i <= 14; i++) {
    const u = (PI * i) / 14;
    for (let j = 0; j < sides; j++) {
      const t = (2 * PI * j) / sides;
      const lx = r * sin(u) * cos(t),
        ly = -1.45 * r * cos(u);
      const id = point(
        x + lx * cos(angle) - ly * sin(angle),
        y + ly * cos(angle) + lx * sin(angle),
        z + r * sin(u) * sin(t),
      );
      if (!i) continue;
      const next = j === 0 ? id + sides - 1 : id - 1;
      const sheen = sin(u) * (-cos(t) * 0.7 + 0.39 * sin(t)) + cos(u) * 0.48;
      const tone = sheen > 0.92 ? 8 : sheen > 0.88 ? 5 : sheen > 0.8 ? 4 : sheen > 0.48 ? 2 : 0;
      quad(next - sides, id - sides, id, next, tone);
    }
  }
}
olive(trunk[7], -17, 35, 0.39, 10);
olive(trunk[7], 8, 29, -0.28, 9);
olive(high[2], 30, 40, -0.64, 9);
olive(rear[3], -15, 32, 0.45, 11);
olive(low[4], 11, 24, -0.34, 9);

const mesh = D.meshes.new("Olea europaea");
mesh.from_pydata(vertices, [], faces);
mesh.update();
for (const hex of tones) {
  const mat = D.materials.new("Ink " + hex);
  mat.use_nodes = true;
  const tree = mat.node_tree;
  tree.nodes.clear();
  const dye = tree.nodes.new("ShaderNodeEmission");
  const rgb = [0, 2, 4].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
  dye.inputs.get("Color").default_value = [
    ...rgb.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)),
    1,
  ];
  tree.links.new(
    dye.outputs.get("Emission"),
    tree.nodes.new("ShaderNodeOutputMaterial").inputs.get("Surface"),
  );
  mesh.materials.append(mat);
}
mesh.polygons.foreach_set("material_index", colors);
attach("Olive", mesh);
await ba.session.save({ path: params.path, compress: true });
await ba.render.frame({ path: params.output, device: "GPU" });
