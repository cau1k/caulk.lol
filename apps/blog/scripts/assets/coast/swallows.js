// Baku Psychoscript. The camera sees a patch of sky 52 by 22 units at z=0.
// A perspective lens makes the birds diminish as they bank away from shore.
const { cos, sin, PI, atan2 } = Math;
const turn = 2 * PI;
const fps = 25;
const frames = 16 * fps;
await ba.session.reset({ width: 520, height: 220, fps });
const scene = C.scene;
scene.render.engine = "CYCLES";
scene.cycles.samples = 40;
scene.cycles.use_denoising = false;
scene.cycles.use_adaptive_sampling = false;
scene.cycles.max_bounces = 0;
scene.render.dither_intensity = 0;
scene.render.film_transparent = true;
scene.render.image_settings.file_format = "PNG";
scene.render.image_settings.color_mode = "RGBA";
scene.view_settings.view_transform = "Standard";
scene.frame_end = frames;

function attach(name, data, parent) {
  const obj = D.objects.new(name, data);
  scene.collection.objects.link(obj);
  if (parent) obj.parent = parent;
  return obj;
}

const camera = attach("Over the coast", D.cameras.new("Normal lens"), null);
camera.data.lens = 50;
camera.data.sensor_width = 36;
const distance = (52 * camera.data.lens) / camera.data.sensor_width;
camera.location = [0, 0, distance];
camera.data.clip_end = 160;
scene.camera = camera;

// Linear values for #162f47. No shading variation as the flock turns.
const pigment = D.materials.new("Prussian blue");
pigment.use_nodes = true;
const shader = pigment.node_tree;
shader.nodes.clear();
const ink = shader.nodes.new("ShaderNodeEmission");
ink.inputs.get("Color").default_value = [0.008023, 0.028426, 0.06301, 1];
shader.links.new(
  ink.outputs.get("Emission"),
  shader.nodes.new("ShaderNodeOutputMaterial").inputs.get("Surface"),
);

function mesh(name, vertices, faces, parent) {
  const data = D.meshes.new(name);
  data.from_pydata(vertices, [], faces);
  data.update();
  data.materials.append(pigment);
  return attach(name, data, parent);
}

function swallow() {
  const vertices = [],
    faces = [];
  // The local +Y axis runs from the keel to the tip of the bill.
  for (const [y, r, z] of [
    [-0.38, 0.023, 0.02],
    [-0.2, 0.068, 0],
    [0.01, 0.098, 0],
    [0.14, 0.091, 0.01],
    [0.22, 0.069, 0.023],
    [0.31, 0.074, 0.035],
    [0.36, 0.053, 0.038],
    [0.38, 0.034, 0.03],
    [0.47, 0.001, 0.015],
  ]) {
    for (let i = 0; i < 10; i++) {
      const n = vertices.length;
      const j = i === 9 ? n - 9 : n + 1;
      vertices.push([r * cos((turn * i) / 10), y, z + r * sin((turn * i) / 10)]);
      if (n >= 10) faces.push([n - 10, j - 10, j, n]);
    }
  }
  return mesh("Swallow", vertices, faces, null);
}

function streamer(body, side) {
  const tail = mesh(
    "Outer rectrices",
    [
      [0, 0.04, 0],
      [side * 0.055, 0.04, 0],
      [side * 0.19, -0.48, 0.03],
      [side * 0.078, -0.22, 0.01],
      [0, -0.14, 0],
    ],
    [
      [0, 1, 3, 4],
      [1, 2, 3],
    ],
    body,
  );
  tail.location.y = -0.23;
  return tail;
}

// Cross sections [span, leading edge, trailing edge]. Separate shoulder,
// wrist and primary surfaces share a hinge line, even on the recovery stroke.
const sections = [
  [
    [0.038, 0.17, -0.15],
    [0.21, 0.215, -0.126],
    [0.4, 0.23, -0.085],
  ],
  [
    [0.4, 0.23, -0.085],
    [0.51, 0.218, -0.074],
    [0.63, 0.17, -0.102],
  ],
  [
    [0.63, 0.17, -0.102],
    [0.78, 0.065, -0.16],
    [0.9, -0.07, -0.23],
    [1, -0.315, -0.315],
  ],
];

function wing(parent, side, index) {
  const vertices = [],
    faces = [];
  const pivot = sections[index][0][0];
  for (const [x, leading, trailing] of sections[index]) {
    const n = vertices.length;
    const u = side * (x - pivot);
    const camber = n === 3 ? 0.105 * (leading - trailing) : 0;
    vertices.push([u, leading, 0], [u, (leading + trailing) / 2, camber], [u, trailing, 0]);
    if (n) faces.push([n - 3, n, n + 1, n - 2], [n - 2, n + 1, n + 2, n - 1]);
  }
  const part = mesh(["Shoulder", "Wrist", "Primaries"][index], vertices, faces, parent);
  part.location.x = side * (pivot - (index === 0 ? 0 : sections[index - 1][0][0]));
  return part;
}

// Projected center, flight ellipse, incline, phase, wingspan and beats per loop.
const tracks = [
  [0.72, -1.84, 20.14, 4.74, 0.051, 0.16, 2.75, 37],
  [-1.79, 0.8, 18.32, 7.29, 0.146, 0.093, 2.22, 45],
  [1.44, 1.26, 13.56, 4.76, -0.177, 0.024, 1.65, 44],
  [-1.31, 0.48, 19.1, 8, -0.165, 0.6, 1.41, 52],
  [-0.14, -1.5, 13.8, 6, -0.06, 0.68, 2.09, 46],
];

function glide([x, y, r, h, tilt, phase, , beats], t) {
  const a = turn * (t + phase);
  const u = a - 0.13 * sin(2 * a) + 0.05 * sin(a + beats);
  const dx = r * cos(u);
  const dy = h * sin(u) + 0.85 * sin(2 * u + beats);
  const depth = 1 / (0.85 - 0.15 * sin(u));
  // Brief runs of downstrokes separated by long, open-winged glides.
  const beat = beats * a + 0.74 * sin(2 * a);
  const effort = (0.5 + 0.5 * cos(4 * a + beats)) ** 3;
  const stroke = effort * sin(beat);
  const pitch = -1.06 - 0.11 * sin(2 * u + beats) + 0.062 * stroke;
  const bank = 0.27 + 0.14 * cos(2 * u) + 0.2 * sin(3 * u + beats);
  // The tangent gives heading. Unwrap with the flight angle before keying.
  const heading = tilt + atan2(h * sin(u), h * cos(u) + 1.7 * cos(2 * u + beats));
  return {
    location: [
      depth * (x + dx * cos(tilt) - dy * sin(tilt)),
      depth * (y + dx * sin(tilt) + dy * cos(tilt) - 0.075 * stroke),
      distance * (1 - depth),
    ],
    rotation: [pitch, bank, heading + turn * Math.round((u - heading) / turn)],
    joints: [
      0.16 + 0.06 * sin(3 * u) + 0.62 * stroke,
      -0.24 + effort * (0.43 * sin(beat - 0.85) - 0.2 * sin(beat) - 0.09),
      -0.09 + effort * (0.29 * sin(beat - 1.55) - 0.13 * sin(beat - 0.85)),
    ],
    tail: 0.15 * cos(2 * u) + 0.06 * stroke,
  };
}

function key(obj, channel, index, values) {
  if (!obj.animation_data) {
    obj.animation_data_create();
    obj.animation_data.action = D.actions.new(obj.name + " flight");
  }
  const curve = obj.animation_data.action.fcurve_ensure_for_datablock(obj, channel, { index });
  curve.keyframe_points.add(values.length);
  curve.keyframe_points.foreach_set(
    "co",
    values.flatMap((v, i) => [i + 1, v]),
  );
  curve.update();
}

for (const track of tracks) {
  const bird = swallow();
  // Bank around the spine, turn in the flight plane, then incline it towards the camera.
  bird.rotation_mode = "YZX";
  bird.scale = Array(3).fill(track[6] / 2);
  const poses = Array.from({ length: frames + 1 }, (_, i) => glide(track, 0.739 + i / frames));
  for (const axis of [0, 1, 2]) {
    key(
      bird,
      "location",
      axis,
      poses.map((pose) => pose.location[axis]),
    );
    key(
      bird,
      "rotation_euler",
      axis,
      poses.map((pose) => pose.rotation[axis]),
    );
  }
  for (const side of [-1, 1]) {
    const tail = streamer(bird, side);
    key(
      tail,
      "rotation_euler",
      0,
      poses.map((pose) => pose.tail),
    );
    let joint = bird;
    for (const index of sections.keys()) {
      joint = wing(joint, side, index);
      key(
        joint,
        "rotation_euler",
        1,
        poses.map((pose) => -side * pose.joints[index]),
      );
    }
  }
}

function matrices(frame) {
  scene.frame_set(frame);
  return Array.from(scene.objects).flatMap((obj) =>
    Array.from({ length: 16 }, (_, i) => obj.matrix_world[Math.floor(i / 4)][i % 4]),
  );
}

// The check includes the wing tips. Do not encode the duplicate frame.
const end = matrices(frames + 1);
if (matrices(1).some((v, i) => Math.abs(v - end[i]) > 1e-5)) throw new Error("The flock must loop");
await ba.session.save({ path: params.path, compress: true });
