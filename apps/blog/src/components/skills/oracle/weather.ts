import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  OctahedronGeometry,
  Points,
  PointsMaterial,
  Vector3,
} from "three";

/** Lightning uses ribbons so the core stays legible at the game's small render resolution. */
export function makeWeather() {
  const group = new Group();
  const ribbon = new BufferGeometry();
  const vertices = new BufferAttribute(new Float32Array(3000), 3).setUsage(DynamicDrawUsage);
  ribbon.setAttribute("position", vertices);
  ribbon.setDrawRange(0, 0);
  const auraGeometry = ribbon.clone();
  const auraPositions = auraGeometry.getAttribute("position");
  const lightning = new MeshBasicMaterial({
    color: 0xfcf1d9,
    depthTest: false,
    side: DoubleSide,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  const bolt = new Mesh(ribbon, lightning);
  bolt.frustumCulled = false;
  const corona = lightning.clone();
  corona.color.set(0xa880ff);
  const aura = new Mesh(auraGeometry, corona);
  aura.frustumCulled = false;
  aura.renderOrder = 5;
  bolt.renderOrder = 6;
  group.add(aura, bolt);

  let cursor = 0,
    seed = 1;
  function jitter() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296 - 0.5;
  }
  function fork(start: Vector3, end: Vector3, width: number, branches: boolean) {
    const segments = branches ? 14 : 6;
    const length = start.distanceTo(end);
    let last = start;
    for (let i = 1; i <= segments; i++) {
      const t = i / segments;
      const next = start.clone().lerp(end, t);
      const spread = Math.sin(t * Math.PI) * length * 0.08;
      next.x += jitter() * spread * 2;
      next.y += jitter() * spread;
      const edge = new Vector3(next.y - last.y, last.x - next.x, 0)
        .normalize()
        .multiplyScalar(width * (1 - 0.55 * t));
      for (const [pt, sign] of [
        [last, 1],
        [last, -1],
        [next, 1],
        [next, 1],
        [last, -1],
        [next, -1],
      ] as const) {
        auraPositions.setXYZ(cursor, pt.x + edge.x * sign * 3.8, pt.y + edge.y * sign * 3.8, pt.z);
        vertices.setXYZ(cursor++, pt.x + edge.x * sign, pt.y + edge.y * sign, pt.z);
      }
      if (branches && i % 4 === 0) {
        const tip = next
          .clone()
          .add(new Vector3((i % 8 ? 1 : -1) * length * 0.21, -length * 0.17, 0.12));
        fork(next, tip, width * 0.49, false);
      }
      last = next;
    }
  }

  const grit = new BufferGeometry();
  const specks = new Float32Array(160 * 3);
  for (let i = 0; i < specks.length; i += 3) {
    specks[i] = (Math.random() - 0.5) * 15;
    specks[i + 1] = Math.random() * 8 - 1;
    specks[i + 2] = (Math.random() - 0.5) * 8;
  }
  grit.setAttribute("position", new BufferAttribute(specks, 3));
  const sparks = new Points(
    grit,
    new PointsMaterial({
      color: 0xffd785,
      size: 0.023,
      transparent: true,
      opacity: 0.84,
      depthWrite: false,
    }),
  );
  group.add(sparks);
  const shard = new OctahedronGeometry(1);
  const stone = new MeshBasicMaterial({ color: 0xffffff, vertexColors: false });
  const fragments = new InstancedMesh(shard, stone, 22);
  const transform = new Object3D();
  for (let i = 0; i < fragments.count; i++)
    fragments.setColorAt(i, new Color([0x574f71, 0x362e50, 0xa27957, 0x79648b][i % 4]));
  group.add(fragments);

  const embers = new InstancedMesh(
    shard,
    new MeshBasicMaterial({
      color: 0xffda94,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    }),
    24,
  );
  embers.frustumCulled = false;
  group.add(embers);
  const high = new Vector3();
  function frame(
    t: number,
    age: number,
    side: number,
    palm: Vector3,
    power: number,
    endpoint: Vector3 | null,
    light: number,
    stormSeed: number,
    echo: number,
  ) {
    bolt.visible = aura.visible = age >= 0 && age < 0.64;
    if (bolt.visible) {
      // Keep each fork coherent as the hand and camera move. The smaller return stroke retraces it.
      seed = stormSeed + (age > echo ? 17 : 0);
      cursor = 0;
      high.set(side * (3.25 + Math.sin(stormSeed) * 1.5), 8.5, -1.7);
      fork(high, palm, endpoint ? 0.038 : 0.052, true);
      if (endpoint) fork(palm, endpoint, 0.047, true);
      ribbon.setDrawRange(0, cursor);
      auraGeometry.setDrawRange(0, cursor);
      vertices.needsUpdate = auraPositions.needsUpdate = true;
      lightning.opacity = 0.05 + 0.94 * light;
      corona.opacity = 0.026 + 0.3 * light;
    }
    embers.visible = !!endpoint && age >= 0 && age < 0.85;
    if (endpoint && embers.visible) {
      embers.position.copy(endpoint);
      for (let i = 0; i < embers.count; i++) {
        const a = i * 2.4 + stormSeed,
          speed = 0.7 + (i % 7) * 0.28;
        transform.position.set(
          Math.cos(a) * age * speed,
          Math.sin(a) * age * speed + 0.4 * age - age * age,
          Math.sin(i) * age * 0.4,
        );
        transform.rotation.set(0, 0, a - Math.PI * 0.5);
        const scale = (1 - age / 0.85) * (0.012 + (i % 3) * 0.006);
        transform.scale.set(scale, scale * 3.4, scale);
        transform.updateMatrix();
        embers.setMatrixAt(i, transform.matrix);
      }
      embers.instanceMatrix.needsUpdate = true;
      embers.material.opacity = 1 - age / 0.85;
    }
    sparks.rotation.y = t * 0.066;
    sparks.position.y = Math.sin(t * 0.8) * 0.3;
    for (let i = 0; i < fragments.count; i++) {
      const a = t * (0.22 + (i % 3) * 0.045) + i * 2.4;
      const radius = 2.48 + (i % 4) * 0.34;
      transform.position.set(
        Math.cos(a) * radius,
        1.72 + 0.87 * Math.sin(a * 1.8 + i) + Math.sin(a) * 0.55,
        Math.sin(a) * radius * 0.5 - 0.52,
      );
      transform.rotation.set(t * 0.8 + i, a, t * 0.9 + i);
      const size = (0.04 + (i % 4) * 0.014) * (1 + power * 0.55);
      transform.scale.set(size * 0.69, size * 2.2, size);
      transform.updateMatrix();
      fragments.setMatrixAt(i, transform.matrix);
    }
    fragments.instanceMatrix.needsUpdate = true;
  }
  return { group, frame };
}
