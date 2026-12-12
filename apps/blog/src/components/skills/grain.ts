import { DataTexture, NearestFilter, RepeatWrapping, RGBAFormat } from "three";

/** A repeating, nearest-filtered pigment map gives the casting and masonry the same chipped surface. */
export function patina() {
  let seed = 211;
  const pixels = new Uint8Array(48 * 48 * 4);
  for (let i = 0; i < pixels.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const chip = seed >>> 24;
    const value = chip < 12 ? 124 : chip < 58 ? 185 : chip < 210 ? 224 : 252;
    pixels.set([value, value, value, 255], i);
  }
  const texture = new DataTexture(pixels, 48, 48, RGBAFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = texture.minFilter = NearestFilter;
  texture.needsUpdate = true;
  return texture;
}

// Both rooms share the same physical screen and ordered light levels.
export function resolution(width: number, height: number) {
  const scale = Math.min(0.83, 720 / width, 510 / height);
  return [Math.round(width * scale), Math.round(height * scale)] as const;
}

export const grain = `
  vec3 dither(vec3 scene) {
    float grain=fract(dot(mod(gl_FragCoord.xy,4.),vec2(.5,.28125)));
    return floor(clamp(scene,0.,1.)*74.+grain)/74.;
  }
`;
