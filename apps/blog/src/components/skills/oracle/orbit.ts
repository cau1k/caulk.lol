import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  Group,
  Line,
  LineBasicMaterial,
  MathUtils,
  type Object3D,
  type PerspectiveCamera,
  Points,
  PointsMaterial,
  Vector2,
  Vector3,
} from "three";
import { makeNimbus } from "./nimbus";

/** Each DOM hit target follows the same world point as the end of its filament.
 * Solve the orbit in the camera plane so a narrow phone still gets the full ellipse. */
export function makeOrbit(gifts: Object3D[]) {
  const group = new Group();
  const lights = gifts.map((_, i) => makeNimbus(i));
  group.add(...gifts, ...lights.map((light) => light.group));
  const count = 42;
  const threads = [0xa6efdd, 0xefc37d].map((color) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage),
    );
    const line = new Line(
      geometry,
      new LineBasicMaterial({
        color,
        transparent: true,
        opacity: 0.6,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );
    line.frustumCulled = false;
    group.add(line);
    return line;
  });
  // Three bright grains run along each thread from wrist to talisman.
  const currents = threads.map((thread) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new BufferAttribute(new Float32Array(9), 3).setUsage(DynamicDrawUsage),
    );
    const mote = new Points(
      geometry,
      new PointsMaterial({
        color: thread.material.color,
        size: 0.061,
        transparent: true,
        opacity: 0.95,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );
    mote.frustumCulled = false;
    group.add(mote);
    return mote;
  });
  const end = new Vector3(),
    cursor = new Vector3(),
    palmNdc = new Vector3(),
    center = new Vector3();
  const lastPositions = [new Vector2(-1, -1), new Vector2(-1, -1)];
  const orbitCenter = new Vector2(0.5, 0.4);
  const facing = [0, 0];
  let angle = 0;
  function frame(
    time: number,
    dt: number,
    approach: number,
    hold: boolean,
    buttons: (HTMLButtonElement | null)[],
    width: number,
    height: number,
    camera: PerspectiveCamera,
    west: Vector3,
    east: Vector3,
    burst: number,
    rite: number,
    choice: number,
    aim: number,
  ) {
    group.visible = buttons.some(Boolean);
    if (!group.visible) {
      angle = 0;
      for (const last of lastPositions) last.set(-1, -1);
      return;
    }
    const pinned = hold || rite > 0.005;
    if (!pinned) angle += dt * (0.38 + burst * 0.8);
    center.copy(west).lerp(east, 0.5).project(camera);
    // The forearms can recoil several icon widths. Let the orbit follow their
    // centre at a slower pace so a cast never snatches a target out from under a tap.
    orbitCenter.x = MathUtils.damp(orbitCenter.x, 0.5 + 0.5 * center.x, 2.3, dt);
    orbitCenter.y = MathUtils.damp(
      orbitCenter.y,
      MathUtils.clamp(0.545 - center.y * 0.5, 0.31, 0.5),
      2.3,
      dt,
    );
    const cx = orbitCenter.x * width,
      cy = orbitCenter.y * height;
    const radius = Math.min(width * 0.34, height * 0.54, cx - 42, width - cx - 42);
    const rise = Math.min(height * 0.18, width * 0.245);
    buttons.forEach((button, index) => {
      if (!button) return;
      const a = angle + index * Math.PI + 2.94;
      const depth = Math.sin(a);
      // Pin the interaction point under the cursor or keyboard focus while the hands keep moving.
      const position = lastPositions[index];
      if (!pinned || position.x < 0) {
        position.set(
          (cx + Math.cos(a) * radius) / width,
          (cy + depth * rise + Math.cos(a) * rise * 0.32) / height +
            Math.sin(time * 1.8 + index) * 0.008,
        );
      }
      const selected = choice === index;
      const travel = selected ? MathUtils.smoothstep(rite, 0.05, 0.89) : 0;
      const x = MathUtils.lerp(position.x, 0.5, travel) * width;
      const y = MathUtils.lerp(position.y, 0.5, travel) * height;
      const palm = index === 0 ? west : east;
      palmNdc.copy(palm).project(camera);
      const z = palmNdc.z - 0.009 - depth * 0.002 - travel * 0.021;
      end.set((x / width) * 2 - 1, 1 - (y / height) * 2, z).unproject(camera);
      button.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) translate(-50%,-50%)`;

      // Keep the mesh and hit area the same apparent size as the camera moves.
      // The two pivots share a 1.3-unit height in Blender.
      const pixels = MathUtils.clamp(Math.min(width, height) * 0.082, 52, 79);
      const projectedSize = cursor
        .set(0, (2 * pixels) / height, z)
        .unproject(camera)
        .distanceTo(center.set(0, 0, z).unproject(camera));
      const gift = gifts[index];
      const grow = selected ? 1 + 1.25 * travel : 1 - rite * 0.96;
      gift.position.copy(end);
      gift.scale.setScalar((projectedSize / 1.3) * (1 + depth * 0.14) * grow);
      facing[index] = MathUtils.damp(
        facing[index],
        Number(hold && aim === (index ? 1 : -1)),
        7,
        dt,
      );
      gift.quaternion.copy(camera.quaternion);
      gift.rotateZ(0.16 * Math.cos(a) + 0.09 * Math.sin(time * 1.7 + index));
      gift.rotateY(
        (0.15 + 1.06 * Math.sin(time * 0.94 + index * 2)) *
          (1 - facing[index] * 0.84) *
          (1 - travel) +
          travel * 6.55,
      );
      gift.rotateX(0.19 * Math.sin(time * 1.3 + index));
      const nimbus = lights[index];
      nimbus.group.position.copy(end);
      nimbus.group.quaternion.copy(camera.quaternion);
      nimbus.group.scale.copy(gift.scale);
      nimbus.frame(time, facing[index] + travel);
      const line = threads[index],
        positions = line.geometry.getAttribute("position");
      const reach = (approach * 0.9 + 0.1) * (1 - rite * 0.86);
      const arch = 0.36 + 0.18 * Math.sin(time * 1.7 + index);
      for (let i = 0; i < count; i++) {
        const f = i / (count - 1),
          tension = Math.sin(f * Math.PI);
        cursor.copy(palm).lerp(end, f);
        cursor.y += tension * arch;
        cursor.z += tension * (0.19 * Math.sin(f * 8 - time * 3 + index) + 0.12);
        cursor.y += tension * 0.064 * Math.sin(f * 17 - time * 4);
        positions.setXYZ(i, cursor.x, cursor.y, cursor.z);
      }
      positions.needsUpdate = true;
      const motes = currents[index].geometry.getAttribute("position");
      for (let i = 0; i < 3; i++) {
        const sample = Math.floor(((i / 3 + time * 0.44) % 1) * (count - 1));
        motes.setXYZ(i, positions.getX(sample), positions.getY(sample), positions.getZ(sample));
      }
      motes.needsUpdate = true;
      line.material.opacity = reach * (0.65 + 0.12 * Math.sin(time * 2.3 + index) + burst * 0.45);
    });
  }
  return { group, frame, dispose: () => lights.forEach((light) => light.dispose()) };
}
