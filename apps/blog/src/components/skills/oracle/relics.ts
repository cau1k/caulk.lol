import {
  AdditiveBlending,
  CanvasTexture,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  NearestFilter,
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

/** Luminous markers sit at the animated palm pivots. */
export function makeRelics() {
  const group = new Group();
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
  function frame(time: number, cast: number, west: Vector3, east: Vector3) {
    stars.forEach((star, i) => {
      star.position.copy(i ? east : west);
      star.position.y += 0.16;
      star.position.z += 0.04;
      star.scale.setScalar((i ? 0.54 : 0.93) + Math.sin(time * 5.3 + i) * 0.08 + cast * 0.5);
    });
    sigil.position.copy(stars[0].position);
    sigil.rotation.set(0.14 * Math.sin(time), time * 1.7, 0.15 * Math.sin(time * 2));
    sigil.scale.setScalar(0.8 + cast * 0.5);
  }
  return {
    group,
    frame,
    dispose() {
      glow.dispose();
    },
  };
}
