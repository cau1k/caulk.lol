import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  Group,
  Line,
  LineBasicMaterial,
  MathUtils,
  type PerspectiveCamera,
  Points,
  PointsMaterial,
  Vector2,
  Vector3,
} from "three";

/** Each DOM hit target follows the same world point as the end of its filament.
 * Solve the orbit in the camera plane so a narrow phone still gets the full ellipse. */
export function makeOrbit() {
  const group = new Group();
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
  ) {
    group.visible = buttons.some(Boolean);
    if (!group.visible) {
      angle = 0;
      for (const last of lastPositions) last.set(-1, -1);
      return;
    }
    if (!hold) angle += dt * (0.38 + burst * 0.8);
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
      if (!hold || position.x < 0) {
        position.set(
          (cx + Math.cos(a) * radius) / width,
          (cy + depth * rise + Math.cos(a) * rise * 0.32) / height +
            Math.sin(time * 1.8 + index) * 0.008,
        );
      }
      const x = position.x * width,
        y = position.y * height;
      const palm = index === 0 ? west : east;
      palmNdc.copy(palm).project(camera);
      end
        .set((x / width) * 2 - 1, 1 - (y / height) * 2, palmNdc.z - depth * 0.002)
        .unproject(camera);
      button.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) translate(-50%,-50%)`;
      button.style.setProperty("--depth", String(0.83 + (depth + 1) * 0.15));
      button.style.setProperty(
        "--roll",
        `${Math.cos(a) * 13 + Math.sin(time * 1.5 + index) * 4}deg`,
      );
      const line = threads[index],
        positions = line.geometry.getAttribute("position");
      const reach = approach * 0.9 + 0.1;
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
  return { group, frame };
}
