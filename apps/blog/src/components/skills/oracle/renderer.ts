import {
  Color,
  DataTexture,
  DirectionalLight,
  DoubleSide,
  FogExp2,
  HemisphereLight,
  InstancedMesh,
  Line,
  type Material,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshPhongMaterial,
  NearestFilter,
  PerspectiveCamera,
  PointLight,
  Points,
  Raycaster,
  RepeatWrapping,
  RGBAFormat,
  Scene,
  Sprite,
  TextureLoader,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { makeAtmosphere } from "./atmosphere";
import type { ScreenPoint, StrikeTarget } from "./impact";
import { makeOrbit } from "./orbit";
import { makeRelics } from "./relics";
import { makeWeather } from "./weather";

export type OracleInput = {
  summoned: boolean;
  strikes: number;
  // Normalized viewport coordinates, with the origin at the lower left.
  target: StrikeTarget | null;
  pick: ((point: ScreenPoint | null) => StrikeTarget) | null;
  speechLevel: () => number;
  icons: (HTMLButtonElement | null)[];
  held: boolean;
  invoking: boolean;
  choice: number;
  startedAt: number;
  onArrival: (() => void) | null;
  aim: number;
  pointerX: number;
  pointerY: number;
  paused: boolean;
  onThunder: (pan: number) => void;
};

/** A repeating, nearest-filtered pigment map gives the casting and masonry the same chipped surface. */
function patina() {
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

export async function mountOracle(host: HTMLElement, input: OracleInput, signal: AbortSignal) {
  const response = await fetch("/media/skills/oracle.glb", { signal });
  if (!response.ok) throw new Error(`Oracle model returned ${response.status}`);
  const [model, sky] = await Promise.all([
    new GLTFLoader().parseAsync(await response.arrayBuffer(), ""),
    new TextureLoader().loadAsync("/media/skills/tempest.webp"),
  ]);
  signal.throwIfAborted();
  const world = new Scene();
  world.fog = new FogExp2(0x221739, 0.046);
  const grain = patina();
  const metal = new MeshLambertMaterial({ vertexColors: true, map: grain, side: DoubleSide });
  const fire = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });
  const enamel = new MeshPhongMaterial({
    vertexColors: true,
    side: DoubleSide,
    flatShading: true,
    shininess: 22,
    specular: 0x65584a,
    fog: false,
  });
  const finishes = new Map<string, Material>([
    ["Oracle fire", fire],
    ["Relic enamel", enamel],
  ]);
  model.scene.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const original = object.material;
    object.material = finishes.get(original.name) ?? metal;
    original.dispose();
  });
  world.add(model.scene);
  const joint = (name: string) => {
    const object = model.scene.getObjectByName(name);
    if (!object) throw new Error(`Missing oracle joint: ${name}`);
    return object;
  };
  const idol = joint("Jupiter"),
    chest = joint("Breastplate"),
    head = joint("Mask"),
    jaw = joint("Jaw");
  const halo = joint("Aureole"),
    dial = joint("OuterDial");
  const limbs = ["West", "East"].map((name, index) => ({
    sign: index === 0 ? -1 : 1,
    shoulder: joint(name + "Shoulder"),
    elbow: joint(name + "Elbow"),
    hand: joint(name + "Hand"),
    spark: joint(name + "Spark"),
    mantle: joint("Mantle" + name),
    brazier: joint("Brazier" + name),
  }));
  const camera = new PerspectiveCamera(37, 1, 0.1, 60);
  world.add(new HemisphereLight(0xffe9d4, 0x6963b4, 1.72));
  const sun = new DirectionalLight(0xffce88, 2.65);
  sun.position.set(-4, 6, 4);
  world.add(sun);
  const rim = new DirectionalLight(0x8a80ff, 2.9);
  rim.position.set(4, 3, -3);
  world.add(rim);
  const arcLight = new PointLight(0xbcaaff, 0, 13);
  world.add(arcLight);
  const weather = makeWeather();
  const relics = makeRelics();
  const orbit = makeOrbit([joint("Quill"), joint("Kithara")]);
  const atmosphere = makeAtmosphere(sky);
  world.add(weather.group, relics.group, orbit.group);
  const renderer = new WebGLRenderer({
    alpha: true,
    antialias: false,
    powerPreference: "low-power",
  });
  renderer.setClearColor(new Color(0x120e22), 0);
  const canvas = renderer.domElement;
  canvas.dataset.actor = "Jupiter";
  canvas.setAttribute("aria-hidden", "true");
  host.append(canvas);
  let aspect = 1,
    stageWidth = 1,
    stageHeight = 1;
  function resize() {
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    stageWidth = width;
    stageHeight = height;
    aspect = width / height;
    camera.aspect = aspect;
    camera.zoom = Math.min(1, Math.max(0.55, aspect * 1.12));
    camera.updateProjectionMatrix();
    // Deliberately render at console resolution, including on high-DPI displays.
    const scale = Math.min(0.83, 720 / width, 510 / height);
    const w = Math.round(width * scale),
      h = Math.round(height * scale);
    renderer.setSize(w, h, false);
    atmosphere.resize(w, h);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();

  const screenHit = new Vector2(),
    endpoint = new Vector3(),
    projected = new Vector3();
  const ray = new Raycaster();
  const pointer = new Vector2();
  // Pick against the camera and joints as last drawn. Keep the clicked point
  // attached to its own piece of armor throughout the recoil and return stroke.
  function pick(point: ScreenPoint | null): StrikeTarget {
    if (!point) {
      const local = new Vector3(0, 1.06, 0.46);
      const contact = (worldPoint: Vector3) => chest.localToWorld(worldPoint.copy(local));
      contact(projected).project(camera);
      return { x: (projected.x + 1) / 2, y: (projected.y + 1) / 2, onActor: true, contact };
    }
    ray.setFromCamera(pointer.set(point.x * 2 - 1, point.y * 2 - 1), camera);
    const [hit] = ray.intersectObject(idol, true);
    if (!hit) return point;
    const local = hit.object.worldToLocal(hit.point);
    return {
      ...point,
      onActor: true,
      contact: (worldPoint) => hit.object.localToWorld(worldPoint.copy(local)),
    };
  }
  let aimed = false,
    stormSeed = 14,
    echo = 0.32,
    lastWide = -10,
    wide = 1,
    rite = 0;
  const framing = new Vector2();
  const west = new Vector3();
  const east = new Vector3();
  let time = 0,
    previous = 0,
    nextBolt = 1.75,
    boltAt = -10,
    side = -1,
    castAt = -10,
    seen = input.strikes,
    approach = 0,
    gaze = 0,
    syllable = 0;
  let visible = true;
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    previous = 0;
  });
  visibility.observe(host);
  function draw(now: number) {
    if (document.hidden || !visible || input.paused) {
      previous = 0;
      return;
    }
    if (previous && now - previous < 1000 / 30) return;
    const dt = previous ? Math.min((now - previous) / 1000, 0.08) : 1 / 30;
    previous = now;
    time += dt;
    if (input.invoking) {
      rite = MathUtils.smoothstep(now - input.startedAt, 0, 860);
    } else {
      rite = MathUtils.damp(rite, 0, 6.4, dt);
    }
    approach = MathUtils.damp(approach, Number(input.summoned), 2.4, dt);
    gaze = MathUtils.damp(gaze, input.aim || input.pointerX * 0.42, 5, dt);
    if (input.strikes !== seen) {
      seen = input.strikes;
      castAt = time;
      boltAt = time;
      aimed = input.target !== null;
      if (input.target) {
        screenHit.set(input.target.x, input.target.y);
        if (input.invoking) framing.copy(screenHit);
      }
      side = aimed ? (screenHit.x < 0.5 ? -1 : 1) : -side;
      // Repeated taps always move the local bolt. Give the wider cloud flare time to decay.
      wide = time - lastWide > 0.9 ? 1 : 0.15;
      if (wide === 1) lastWide = time;
      stormSeed = (Math.random() * 65535) | 0;
      echo = input.target?.returnAfter ?? 0.24 + Math.random() * 0.13;
      nextBolt = time + 5.8;
    } else if (time >= nextBolt) {
      boltAt = time;
      aimed = false;
      wide = 0.85;
      lastWide = time;
      echo = 0.25 + Math.random() * 0.15;
      stormSeed = (Math.random() * 65535) | 0;
      side = -side;
      nextBolt = time + 4.6 + Math.random() * 1.8;
      input.onThunder(side);
    }
    const age = time - castAt;
    const cast = age < 1.5 ? Math.sin(Math.PI * Math.min(1, age / 0.65)) * Math.exp(-age * 0.9) : 0;
    const recoil = age < 1.8 ? Math.sin(age * 8) * Math.exp(-age * 2.8) : 0;
    // Raise the receiving arm before a natural strike, hold at impact, then release.
    const windup = MathUtils.smoothstep(time, nextBolt - 0.8, nextBolt);
    const discharge = time >= boltAt ? Math.exp(-(time - boltAt) * 3.4) : 0;
    const turn = side * (discharge - windup);
    const idle = Math.sin(time * 1.5);
    idol.position.set(
      Math.sin(time * 0.63) * 0.14,
      Math.sin(time * 1.6) * 0.12 + approach * 0.22,
      -approach * 1.9,
    );
    idol.rotation.set(
      0.025 * Math.sin(time * 0.9) - cast * 0.14,
      0.17 * Math.sin(time * 0.83) + gaze * 0.16 + turn * 0.21,
      -0.047 * Math.sin(time * 1.3),
    );
    chest.rotation.z = 0.037 * Math.sin(time * 1.7) - turn * 0.12;
    head.rotation.set(
      0.065 * Math.sin(time * 1.68) - cast * 0.28,
      0.29 * Math.sin(time * 1.05) + gaze * 0.36 + turn * 0.43,
      0.074 * Math.sin(time * 1.34),
    );
    const mouth = input.speechLevel();
    syllable = MathUtils.damp(syllable, mouth, mouth > syllable ? 30 : 15, dt);
    jaw.rotation.x = syllable * 0.32 + 0.1 + 0.09 * Math.sin(time * 3.1) + cast * 0.3;
    jaw.position.y = 0.092 - syllable * 0.2 + 0.032 * Math.sin(time * 3.1);
    limbs.forEach(({ sign, shoulder, elbow, hand, mantle, brazier }, i) => {
      const catchBolt = sign === side ? discharge : windup;
      const wave = Math.sin(time * 1.55 + i * 2.28);
      shoulder.rotation.set(
        -0.12 + 0.17 * wave,
        -sign * 0.16 * Math.cos(time * 1.08 + i),
        sign * (0.22 * wave + 0.56 * cast + catchBolt * 0.68),
      );
      elbow.rotation.set(
        -0.12 + 0.23 * Math.sin(time * 1.1 + i),
        sign * 0.23 * Math.sin(time * 1.23 + i),
        sign * (0.17 + 0.31 * Math.sin(time * 1.55 + i + 0.6) + 0.44 * cast + catchBolt * 0.44),
      );
      hand.rotation.set(
        0.21 * Math.sin(time * 2.2 + i),
        sign * (0.28 * Math.cos(time * 1.52 + i)),
        sign * (wave * 0.21 - cast * 0.32 - catchBolt * 0.4),
      );
      mantle.rotation.set(
        0.13 * Math.sin(time * 2 + i),
        sign * 0.17 * Math.sin(time * 1.4 + i),
        sign * (0.09 + 0.13 * wave + 0.13 * cast),
      );
      brazier.scale.y = 1.15 + 0.32 * Math.sin(time * 7 + i) + 0.17 * Math.sin(time * 11 + i);
    });
    halo.rotation.z = time * 0.18;
    dial.rotation.z = -time * 0.105;
    halo.position.y = dial.position.y = 3.1 + idol.position.y;
    halo.position.z = dial.position.z = -0.85 + idol.position.z;
    limbs[0].spark.getWorldPosition(west);
    limbs[1].spark.getWorldPosition(east);
    camera.position.set(
      rite * (framing.x - 0.5) * 5.8 +
        input.pointerX * 0.32 +
        Math.sin(time * 0.44) * 0.14 +
        cast * 0.8 +
        recoil * 0.34,
      2.3 + rite * (framing.y - 0.5) * 3.6 + input.pointerY * 0.1 + cast * 0.12,
      9.35 - rite * 2.8 - 0.52 * approach - 1.7 * cast,
    );
    camera.lookAt(
      (framing.x - 0.5) * rite * 6,
      (aspect < 0.8 ? 1.08 : 1.72) + (framing.y - 0.5) * rite * 3.2,
      0,
    );
    camera.rotation.z += 0.012 * idle + recoil * 0.055;
    camera.updateMatrixWorld();
    const palm = side < 0 ? west : east;
    projected.copy(palm).project(camera);
    if (aimed && input.target?.contact) {
      projected.copy(input.target.contact(endpoint)).project(camera);
      screenHit.set((projected.x + 1) / 2, (projected.y + 1) / 2);
    } else if (aimed) {
      endpoint.set(screenHit.x * 2 - 1, screenHit.y * 2 - 1, projected.z - 0.003).unproject(camera);
    } else {
      screenHit.set((projected.x + 1) * 0.5, (projected.y + 1) * 0.5);
    }
    const ageBolt = time - boltAt;
    const light = Math.max(
      0,
      Math.exp(-ageBolt * 8),
      ageBolt >= echo ? 0.72 * Math.exp(-(ageBolt - echo) * 13) : 0,
    );
    arcLight.position.copy(aimed ? endpoint : palm);
    arcLight.intensity = 32 * light;
    rim.intensity = 2.9 + 1.8 * light * wide;
    relics.frame(time, cast, west, east);
    orbit.frame(
      time,
      dt,
      approach,
      input.held,
      input.icons,
      stageWidth,
      stageHeight,
      camera,
      west,
      east,
      cast,
      rite,
      input.choice,
      input.aim,
    );
    weather.frame(time, ageBolt, side, palm, cast, aimed ? endpoint : null, light, stormSeed, echo);
    atmosphere.render(
      renderer,
      world,
      camera,
      time,
      ageBolt,
      screenHit,
      light * wide,
      aimed ? 1 : 0.48,
      rite,
      framing,
    );
    // Commit the reader and its arrival sound only after the last seal frame was drawn.
    if (input.invoking && rite === 1) input.onArrival?.();
  }
  draw(0);
  input.pick = pick;
  host.dataset.ready = "";
  renderer.setAnimationLoop(draw);
  return () => {
    input.pick = null;
    observer.disconnect();
    visibility.disconnect();
    renderer.setAnimationLoop(null);
    const materials = new Set<Material>();
    world.traverse((object) => {
      if (object instanceof InstancedMesh) object.dispose();
      if (object instanceof Mesh || object instanceof Points || object instanceof Line)
        object.geometry.dispose();
      if (
        object instanceof Mesh ||
        object instanceof Points ||
        object instanceof Line ||
        object instanceof Sprite
      ) {
        for (const material of [object.material].flat()) materials.add(material);
      }
    });
    for (const material of materials) material.dispose();
    relics.dispose();
    orbit.dispose();
    atmosphere.dispose();
    grain.dispose();
    renderer.dispose();
    canvas.remove();
    for (const icon of input.icons) {
      icon?.style.removeProperty("transform");
    }
    delete host.dataset.ready;
  };
}
