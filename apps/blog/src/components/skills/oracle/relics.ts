import {
  AdditiveBlending,
  CanvasTexture,
  DoubleSide,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  NearestFilter,
  Object3D,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
} from "three";
import type { Vector3 } from "three";

function pixels(width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const tile = document.createElement("canvas");
  tile.width = width;
  tile.height = height;
  const ctx = tile.getContext("2d");
  if (!ctx) throw new Error("Could not paint oracle texture");
  paint(ctx);
  const texture = new CanvasTexture(tile);
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = NearestFilter;
  return texture;
}

/** The votives are little offerings circling the god. The two larger cards are the selectable gifts. */
export function makeRelics() {
  const group = new Group();
  const stamp = pixels(32, 46, (ctx) => {
    ctx.fillStyle = "#151426";
    ctx.fillRect(0, 0, 32, 46);
    ctx.strokeStyle = "#a98a52";
    ctx.strokeRect(1.5, 1.5, 29, 43);
    ctx.strokeStyle = "#55445b";
    ctx.strokeRect(3.5, 3.5, 25, 39);
    for (const [x, y] of [
      [5, 5],
      [24, 5],
      [5, 37],
      [24, 37],
    ]) {
      ctx.fillStyle = "#d2a86a";
      ctx.fillRect(x, y, 3, 3);
    }
    ctx.strokeStyle = "#695e69";
    ctx.beginPath();
    ctx.moveTo(16, 8);
    ctx.lineTo(24, 22);
    ctx.lineTo(16, 36);
    ctx.lineTo(8, 22);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = "#e0b367";
    ctx.beginPath();
    ctx.moveTo(18, 12);
    ctx.lineTo(11, 24);
    ctx.lineTo(16, 23);
    ctx.lineTo(13, 32);
    ctx.lineTo(22, 19);
    ctx.lineTo(17, 21);
    ctx.fill();
  });
  const votives = new InstancedMesh(
    new PlaneGeometry(0.4, 0.59),
    new MeshBasicMaterial({ map: stamp, side: DoubleSide }),
    12,
  );
  group.add(votives);
  const glow = pixels(48, 48, (ctx) => {
    const fill = ctx.createRadialGradient(24, 24, 0, 24, 24, 24);
    fill.addColorStop(0, "#fffbeb");
    fill.addColorStop(0.13, "#ffd693dd");
    fill.addColorStop(0.4, "#f084682e");
    fill.addColorStop(1, "#6271f500");
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, 48, 48);
  });
  const light = new SpriteMaterial({
    map: glow,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const stars = [new Sprite(light), new Sprite(light)];
  group.add(...stars);
  const mark = new Shape();
  mark.moveTo(0.17, 0.36);
  mark.lineTo(-0.23, -0.03);
  mark.lineTo(-0.025, -0.016);
  mark.lineTo(-0.18, -0.39);
  mark.lineTo(0.25, 0.09);
  mark.lineTo(0.038, 0.05);
  mark.closePath();
  const sigil = new Mesh(
    new ShapeGeometry(mark),
    new MeshBasicMaterial({ color: 0xffe9a0, side: DoubleSide, fog: false }),
  );
  group.add(sigil);
  const transform = new Object3D();
  function frame(time: number, summoned: number, cast: number, west: Vector3, east: Vector3) {
    stars.forEach((star, i) => {
      star.position.copy(i ? east : west);
      star.position.y += 0.16;
      star.position.z += 0.04;
      star.scale.setScalar((i ? 0.54 : 0.93) + Math.sin(time * 5.3 + i) * 0.08 + cast * 0.5);
    });
    sigil.position.copy(stars[0].position);
    sigil.rotation.set(0.14 * Math.sin(time), time * 1.7, 0.15 * Math.sin(time * 2));
    sigil.scale.setScalar(0.8 + cast * 0.5);
    votives.visible = summoned > 0.008;
    if (!votives.visible) return;
    for (let i = 0; i < votives.count; i++) {
      const a = (i / votives.count) * Math.PI * 2 + time * 0.28 + summoned * 1.4;
      const r = 3.8 + (i % 3) * 0.39;
      transform.position.set(
        Math.cos(a) * r,
        1.34 + Math.sin(a * 2 + 0.3) * 0.84 + (i % 3) * 0.23,
        Math.sin(a) * 2.05 - 2.2,
      );
      transform.rotation.set(
        0.18 * Math.cos(a * 2),
        -0.58 * Math.sin(a) + 0.5 * Math.cos(time * 0.9 + i),
        0.43 * Math.cos(a),
      );
      transform.scale.setScalar(summoned * (0.68 + (i % 3) * 0.14));
      transform.updateMatrix();
      votives.setMatrixAt(i, transform.matrix);
    }
    votives.instanceMatrix.needsUpdate = true;
  }
  return {
    group,
    frame,
    dispose() {
      stamp.dispose();
      glow.dispose();
    },
  };
}
