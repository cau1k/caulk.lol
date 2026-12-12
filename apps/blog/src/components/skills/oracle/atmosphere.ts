import { grain } from "../grain";
import {
  Camera,
  DataTexture,
  LinearFilter,
  Mesh,
  NearestFilter,
  PlaneGeometry,
  RepeatWrapping,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  type Texture,
  Vector2,
  type WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import fragmentShader from "./storm.frag?raw";

/** Seamless density map shared by the cloud banks. Bake the octaves once, then advect them on the GPU. */
function clouds() {
  let seed = 7301;
  function octave(size: number) {
    const grid = Float32Array.from({ length: size * size }, () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    });
    return (u: number, v: number) => {
      const x = u * size,
        y = v * size,
        i = Math.floor(x),
        j = Math.floor(y);
      const dx = x - i,
        dy = y - j,
        s = dx * dx * (3 - 2 * dx),
        t = dy * dy * (3 - 2 * dy);
      const at = (a: number, b: number) => grid[(a % size) + (b % size) * size];
      return (
        (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) +
        (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t
      );
    };
  }
  const octaves = [4, 8, 16, 32, 64].map(octave);
  const pixels = new Uint8Array(128 * 128 * 4);
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 128; x++) {
      const density = octaves.reduce(
        (sum, noise, i) => sum + noise(x / 128, y / 128) * 0.5 ** (i + 1),
        0,
      );
      pixels.set([density * 255, density * 255, density * 255, 255], (x + y * 128) * 4);
    }
  const texture = new DataTexture(pixels, 128, 128, RGBAFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** Composite the low-resolution temple, sky, fog and shockwave together. HTML controls stay sharp. */
export function makeAtmosphere(sky: Texture) {
  const target = new WebGLRenderTarget(1, 1, {
    minFilter: NearestFilter,
    magFilter: NearestFilter,
    colorSpace: SRGBColorSpace,
  });
  sky.magFilter = sky.minFilter = NearestFilter;
  const density = clouds();
  const uniforms = {
    temple: { value: target.texture },
    sky: { value: sky },
    noiseMap: { value: density },
    size: { value: new Vector2(1, 1) },
    origin: { value: new Vector2(0.5, 0.5) },
    time: { value: 0 },
    seal: { value: 0 },
    focus: { value: new Vector2(0.5, 0.5) },
    age: { value: 10 },
    flare: { value: 0 },
    power: { value: 0 },
  };
  const material = new ShaderMaterial({
    uniforms,
    fragmentShader: grain + fragmentShader,
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  });
  const screen = new Scene(),
    eye = new Camera();
  const quad = new Mesh(new PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  screen.add(quad);
  return {
    resize(width: number, height: number) {
      target.setSize(width, height);
      uniforms.size.value.set(width, height);
    },
    render(
      renderer: WebGLRenderer,
      world: Scene,
      camera: Camera,
      t: number,
      age: number,
      uv: Vector2,
      light: number,
      power: number,
      rite: number,
      focus: Vector2,
    ) {
      uniforms.time.value = t;
      uniforms.age.value = age;
      uniforms.flare.value = light;
      uniforms.power.value = power;
      uniforms.origin.value.copy(uv);
      uniforms.seal.value = rite;
      uniforms.focus.value.copy(focus);
      renderer.setRenderTarget(target);
      renderer.render(world, camera);
      renderer.setRenderTarget(null);
      renderer.render(screen, eye);
    },
    dispose() {
      quad.geometry.dispose();
      material.dispose();
      target.dispose();
      density.dispose();
      sky.dispose();
    },
  };
}
