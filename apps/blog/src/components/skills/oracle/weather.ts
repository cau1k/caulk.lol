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
  const lightning = new MeshBasicMaterial({
    color: 0xe1d4ff,
    side: DoubleSide,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  const bolt = new Mesh(ribbon, lightning);
  bolt.frustumCulled = false;
  group.add(bolt);

  let cursor = 0;
  function fork(start: Vector3, end: Vector3, width: number, branches: boolean) {
    const segments = branches ? 14 : 6;
    const length = start.distanceTo(end);
    let last = start;
    for (let i = 1; i <= segments; i++) {
      const t = i / segments;
      const next = start.clone().lerp(end, t);
      const spread = Math.sin(t * Math.PI) * length * 0.08;
      next.x += (Math.random() - 0.5) * spread * 2;
      next.y += (Math.random() - 0.5) * spread;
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

  let redraw = -1;
  function frame(t: number, age: number, side: number, palm: Vector3, power: number) {
    bolt.visible = age >= 0 && age < 0.59;
    if (bolt.visible) {
      const step = Math.floor(age * 11);
      if (step !== redraw) {
        cursor = 0;
        fork(new Vector3(side * 3.6, 7.8, -1.7), palm, 0.045, true);
        if (power > 0.15) fork(palm, new Vector3(-side * 2.8, -0.23, 1.1), 0.027, true);
        ribbon.setDrawRange(0, cursor);
        vertices.needsUpdate = true;
        redraw = step;
      }
      lightning.opacity = Math.exp(-age * 3.5);
    } else redraw = -1;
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
