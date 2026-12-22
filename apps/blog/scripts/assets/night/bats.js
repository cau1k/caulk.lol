// Psychoscript for Baku. The camera looks down the Z axis at a 64 × 40 window.
const { cos, sin, PI } = Math;
const turns = 2 * PI;
const frames = 240;
const opening = 0.687;
await ba.session.reset({ width: 640, height: 400, fps: 20 });
const scene = C.scene;
scene.render.engine = "CYCLES";
scene.cycles.samples = 32;
scene.render.dither_intensity = 0;
scene.cycles.use_denoising = false;
scene.cycles.use_adaptive_sampling = false;
scene.cycles.max_bounces = 0;
scene.render.film_transparent = true;
scene.render.image_settings.file_format = "PNG";
scene.render.image_settings.color_mode = "RGBA";
scene.view_settings.view_transform = "Standard";
scene.frame_end = frames;

function attach(name, data, parent) {
  const item = D.objects.new(name, data);
  scene.collection.objects.link(item);
  if (parent) item.parent = parent;
  return item;
}

const camera = attach("Flight window", D.cameras.new("Moon lens"), null);
camera.data.lens = 45;
camera.data.sensor_width = 36;
camera.data.clip_end = 250;
camera.location = [0, 0, 80];
scene.camera = camera;

// A constant surface keeps the silhouette's value independent of the wing angle.
const pigment = D.materials.new("Soot");
pigment.use_nodes = true;
const shader = pigment.node_tree;
shader.nodes.clear();
const ink = shader.nodes.new("ShaderNodeEmission");
ink.inputs.get("Color").default_value = [0.00242, 0.00242, 0.00273, 1];
shader.links.new(
  ink.outputs.get("Emission"),
  shader.nodes.new("ShaderNodeOutputMaterial").inputs.get("Surface"),
);

function surface(name, vertices, faces, parent) {
  const mesh = D.meshes.new(name);
  mesh.from_pydata(vertices, [], faces);
  mesh.update();
  mesh.materials.append(pigment);
  return attach(name, mesh, parent);
}

function torso(name) {
  const body = attach(name, null, null);
  // Longitudinal rings from the tail membrane through the shoulders and short muzzle.
  const rings = [
    [-0.33, 0.005, 0.004],
    [-0.21, 0.038, 0.03],
    [-0.12, 0.065, 0.06],
    [0.01, 0.092, 0.083],
    [0.092, 0.071, 0.061],
    [0.14, 0.08, 0.068],
    [0.19, 0.046, 0.043],
    [0.22, 0.003, 0.004],
  ];
  const vertices = [],
    faces = [];
  for (const [y, w, h] of rings) {
    for (let j = 0; j < 10; j++) {
      const theta = (turns * j) / 10;
      const n = vertices.length;
      vertices.push([w * cos(theta), y, h * sin(theta)]);
      const q = j === 9 ? n - 9 : n + 1;
      if (n >= 10) faces.push([n - 10, n, q, q - 10]);
    }
  }
  for (const side of [-1, 1]) {
    const n = vertices.length;
    vertices.push(
      [side * 0.015, 0.155, 0.01],
      [side * 0.08, 0.09, 0.005],
      [side * 0.1, 0.178, 0.03],
      [side * 0.127, 0.3, 0.072],
    );
    faces.push([n, n + 1, n + 2], [n, n + 2, n + 3]);
  }
  surface(name + " · ears and body", vertices, faces, body);
  return body;
}

// At each rib the skin stretches toward a fingertip. Between ribs it bows inward;
// the y and z offsets taper at each panel seam to keep each joint watertight.
const panels = [
  [
    [0.045, 0.04, -0.23, 0],
    [0.206, 0.15, -0.28, 0.14],
    [0.421, 0.338, -0.18, 0.158],
  ],
  [
    [0.421, 0.338, -0.18, 0],
    [0.492, 0.3, -0.172, 0.025],
    [0.694, 0.34, -0.104, 0.157],
  ],
  [
    [0.694, 0.34, -0.104, 0],
    [1, 0.397, 0.397, 0.18],
  ],
];

function membrane(index, direction, parent) {
  const vertices = [],
    faces = [];
  const span = panels[index];
  const root = span[0][0];
  for (let i = 1; i < span.length; i++) {
    const [x0, front0, rear0] = span[i - 1];
    const [x1, front1, rear1, depth] = span[i];
    for (let j = i === 1 ? 0 : 1; j <= 8; j++) {
      const t = j / 8;
      const x = direction * (x0 + (x1 - x0) * t - root);
      const arc = 4 * t * (1 - t);
      const front = front0 + (front1 - front0) * t + arc * (i === 1 ? 0.012 : 0.02);
      const rear = rear0 + (rear1 - rear0) * t + Math.sqrt(arc) * depth;
      const n = vertices.length;
      vertices.push([x, front, 0.006], [x, 0.45 * front + 0.55 * rear, 0.035 * arc], [x, rear, 0]);
      if (n) faces.push([n - 3, n, n + 1, n - 2], [n - 2, n + 1, n + 2, n - 1]);
    }
  }
  const panel = surface("Membrane", vertices, faces, parent);
  panel.location.x = direction * (root - (index === 0 ? 0 : panels[index - 1][0][0]));
  return panel;
}

// Use the Baku action API to insert the entire run at once for each channel.
function curve(obj, channel, index, values) {
  if (!obj.animation_data) {
    obj.animation_data_create();
    obj.animation_data.action = D.actions.new(obj.name + " flight");
  }
  const fcurve = obj.animation_data.action.fcurve_ensure_for_datablock(obj, channel, { index });
  fcurve.keyframe_points.add(values.length);
  fcurve.keyframe_points.foreach_set(
    "co",
    values.flatMap((v, i) => [i + 1, v]),
  );
  fcurve.update();
}

// Center, signed radii, tilt, phase, wingspan, wingbeats. The six orbits leave
// breathing room between silhouettes as they drift across the face of the moon.
const flock = [
  [-0.35, 3.83, 18.34, 5.12, 0.366, 0.544, 5.28, 32],
  [-3.78, -5.22, 23.97, -10.49, 0.071, 0.29, 2.9, 38],
  [6.39, 5.55, 21.16, -8.78, -0.27, 0.85, 3.7, 35],
  [-4.78, 1.32, 17.77, 9.89, -0.11, 0.038, 2.2, 40],
  [4.59, -2.48, 20.23, 10.33, 0.011, 0.45, 3.4, 37],
  [1, 2, 13, 6, 0.39, 0.13, 1.9, 41],
];

function pose([x, y, r, h, tilt, offset, , beats], t) {
  const p = turns * (t + offset);
  const angle = p + 0.09 * sin(2 * p + beats) - 0.13 * sin(p + beats);
  const dx = r * cos(angle);
  const dy = h * sin(angle);
  // Plan the orbits in the image plane, then unproject at each bat's distance.
  const depth = 1 / (0.79 + 0.21 * cos(angle + 0.55 * beats));
  const beat = p * beats + 0.78 * sin(3 * p) + 0.43 * sin(5 * p);
  const amplitude = 0.14 + 0.86 * (0.5 + 0.5 * cos(3 * p + beats)) ** 0.46;
  const stroke = amplitude * sin(beat);
  const roll = 0.35 * sin(angle - 0.63) + 0.2 * sin(3 * p);
  return {
    x: depth * (x + dx * cos(tilt) - dy * sin(tilt) + 0.92 * cos(3 * p + beats)),
    y:
      depth *
      (y +
        dx * sin(tilt) +
        dy * cos(tilt) +
        1.25 * sin(3 * p + beats) +
        0.52 * sin(6 * p - beats) -
        0.13 * stroke),
    z: 80 * (1 - depth),
    pitch: -0.51 - 0.16 * cos(p + beats) + 0.061 * stroke,
    yaw: 0.61 * sin(angle) + 0.23 * sin(3 * p + beats),
    roll,
    // Distal joints follow the muscle impulse, with flexion on recovery.
    bend: [
      0.1 + 0.78 * stroke,
      amplitude * (0.55 * sin(beat - 1.04) - 0.28 * sin(beat) - 0.17),
      amplitude * (0.38 * sin(beat - 1.8) - 0.22 * sin(beat - 1.04)),
    ],
  };
}

for (const track of flock) {
  const bat = torso("Night flight");
  const halfSpan = track[6] / 2;
  bat.scale = [halfSpan, halfSpan, halfSpan];
  const samples = Array.from({ length: frames + 1 }, (_, i) => pose(track, i / frames + opening));
  for (const [i, key] of ["x", "y", "z"].entries()) {
    curve(
      bat,
      "location",
      i,
      samples.map((sample) => sample[key]),
    );
    const axis = ["pitch", "roll", "yaw"][i];
    curve(
      bat,
      "rotation_euler",
      i,
      samples.map((sample) => sample[axis]),
    );
  }
  for (const side of [-1, 1]) {
    let joint = bat;
    for (const index of panels.keys()) {
      joint = membrane(index, side, joint);
      curve(
        joint,
        "rotation_euler",
        1,
        samples.map((sample) => -side * sample.bend[index]),
      );
    }
  }
}

// Sample one extra frame to check the seam, then encode only [1, 240].
function transforms(frame) {
  scene.frame_set(frame);
  return Array.from(scene.objects).flatMap((obj) =>
    Array.from({ length: 16 }, (_, i) => obj.matrix_world[Math.floor(i / 4)][i % 4]),
  );
}
const end = transforms(frames + 1);
if (transforms(1).some((v, i) => Math.abs(v - end[i]) > 1e-5)) {
  throw new Error("The last bat pose must meet the first");
}
await ba.session.save({ path: params.path, compress: true });
