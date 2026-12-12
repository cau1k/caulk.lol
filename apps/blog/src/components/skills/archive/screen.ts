import {
  Camera,
  CanvasTexture,
  Mesh,
  NearestFilter,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Texture,
  Vector2,
  VideoTexture,
  WebGLRenderer,
} from "three";
import { grain, patina, resolution } from "../grain";
import forum from "./forum.frag?raw";

/** Project the independently timed Blender renders through the temple's
 * low-resolution screen. Sample the original display colors exactly once. */
export function projection(
  canvas: HTMLCanvasElement,
  film: HTMLVideoElement,
  figure: HTMLCanvasElement,
  sky: HTMLCanvasElement,
  bowl: HTMLImageElement,
  tall: boolean,
  onReady: () => void,
) {
  // Ask the browser first. Three throws during construction if the driver
  // denies a context, which would unmount the whole archive and its books.
  const context = canvas.getContext("webgl2", { antialias: false, depth: false });
  if (!context) {
    console.error("Cannot project the forum without a WebGL 2 context");
    return;
  }
  const renderer = new WebGLRenderer({ canvas, context });
  const actor = new CanvasTexture(figure);
  const air = new CanvasTexture(sky);
  const room = new VideoTexture(film);
  const stone = patina();
  const brass = new Texture(bowl);
  brass.needsUpdate = true;
  for (const texture of [actor, air, room, brass]) {
    texture.minFilter = texture.magFilter = NearestFilter;
    texture.generateMipmaps = false;
  }
  const size = new Vector2();
  const material = new ShaderMaterial({
    uniforms: {
      actor: { value: actor },
      air: { value: air },
      room: { value: room },
      brass: { value: brass },
      chips: { value: stone },
      size: { value: size },
      tall: { value: tall },
    },
    vertexShader: "varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: grain + forum,
    depthWrite: false,
    depthTest: false,
  });
  const screen = new Scene();
  const eye = new Camera();
  const quad = new Mesh(new PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  screen.add(quad);
  function resize() {
    const [w, h] = resolution(canvas.clientWidth, canvas.clientHeight);
    size.set(w, h);
    renderer.setSize(w, h, false);
  }
  let first = true;
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  return {
    paint(weatherChanged: boolean) {
      // A decoder may report 'playing' while its first frame is still black.
      if (film.error || film.readyState < 2 || (first && film.currentTime <= 0)) return;
      actor.needsUpdate = true;
      if (weatherChanged) air.needsUpdate = true;
      renderer.render(screen, eye);
      // Keep the complete poster until the first projected frame is drawn.
      if (first) {
        first = false;
        onReady();
      }
    },
    dispose() {
      observer.disconnect();
      for (const texture of [actor, air, room, stone, brass]) texture.dispose();
      quad.geometry.dispose();
      material.dispose();
      renderer.dispose();
    },
  };
}
