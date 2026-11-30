import {
  AnimationMixer,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  type Texture,
  WebGLRenderer,
} from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

export type FooterPlayback = {
  setPlaying: (play: boolean) => void;
  duration: number;
  renderAt: (seconds: number) => void;
  dispose: () => void;
};

/** Play the camera and the stair climber on one Blender timeline. The sky remains
 * transparent and the traveler's shadow follows his feet across the treads. */
export async function loadFooterScene(
  host: HTMLElement,
  signal: AbortSignal,
): Promise<FooterPlayback> {
  const response = await fetch("/media/colonnade.glb", { signal });
  if (!response.ok) throw new Error(`Footer model returned HTTP ${response.status}`);
  // The Blender export is packed with gltfpack -cc -ce ext -vp 16 -vt 16 -af 24 -km -kn.
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const model = await loader.parseAsync(await response.arrayBuffer(), "");
  signal.throwIfAborted();
  const [camera] = model.cameras;
  const [clip] = model.animations;
  const { scene } = model;
  const sunlight = scene.getObjectByProperty("isDirectionalLight", true);
  if (!(camera instanceof PerspectiveCamera) || !clip)
    throw new Error("Missing animated footer camera");
  if (!(sunlight instanceof DirectionalLight)) throw new Error("Missing terrace sunlight");

  const renderer = new WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.domElement.className = "absolute inset-0 size-full";
  renderer.domElement.setAttribute("aria-hidden", "true");
  // The glTF loader parents the sun's target to the light. Reparent it before
  // aiming across the stairs so that the carved undersides cast distinct shadows.
  scene.add(sunlight.target);
  sunlight.target.position.set(1, 4, -10);
  sunlight.position.set(-16, 21, -2);
  sunlight.intensity = 3.55;
  sunlight.castShadow = true;
  Object.assign(sunlight.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, far: 100 });
  sunlight.shadow.camera.updateProjectionMatrix();
  sunlight.shadow.mapSize.set(1024, 1024);
  sunlight.shadow.normalBias = 0.035;

  // Cool reflected skylight picks out the far edge of the foliage and statuary.
  const rim = new DirectionalLight(0xb7decf, 0.62);
  rim.position.set(12, 12, -15);
  rim.target.position.set(0, 4, -6);
  scene.add(rim, rim.target, new HemisphereLight(0xe0eaff, 0x94816d, 0.8));
  const textures = new Set<Texture>();
  scene.traverse((object) => {
    if (object instanceof Mesh) {
      object.castShadow = true;
      object.receiveShadow = true;
      for (const material of [object.material].flat()) {
        if (!(material instanceof MeshStandardMaterial)) continue;
        material.onBeforeCompile = tintTerrace;
        if (material.map) textures.add(material.map);
        if (material.normalMap) textures.add(material.normalMap);
      }
    }
  });
  // Preserve the etched stone grain when a stair tread recedes into the distance.
  const anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  for (const texture of textures) texture.anisotropy = anisotropy;
  const mixer = new AnimationMixer(scene);
  mixer.clipAction(clip).play();
  mixer.update(0);
  const resize = () => {
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  };
  resize();
  host.append(renderer.domElement);
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  let previous: number | undefined;
  function frame(time: number) {
    if (previous !== undefined && time - previous < 1000 / 30) return;
    mixer.update(previous === undefined ? 0 : (time - previous) / 1000);
    previous = time;
    renderer.render(scene, camera);
  }
  return {
    duration: clip.duration,
    // The still poster and MP4 sample the exact public camera, materials and gait.
    renderAt(seconds) {
      mixer.setTime(seconds);
      renderer.render(scene, camera);
    },
    setPlaying(play) {
      previous = undefined;
      renderer.setAnimationLoop(play ? frame : null);
    },
    dispose() {
      observer.disconnect();
      renderer.setAnimationLoop(null);
      mixer.stopAllAction();
      scene.traverse((object) => {
        if (object instanceof DirectionalLight) object.shadow.dispose();
        if (!(object instanceof Mesh)) return;
        object.geometry.dispose();
        for (const material of [object.material].flat()) material.dispose();
      });
      for (const texture of textures) {
        texture.dispose();
        if (typeof ImageBitmap !== "undefined" && texture.image instanceof ImageBitmap) {
          texture.image.close();
        }
      }
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

// Grade the lit surfaces in display space. Leaving alpha intact keeps the page's
// star field visible between columns in the live scene and its baked posters.
const tintTerrace: MeshStandardMaterial["onBeforeCompile"] = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <colorspace_fragment>",
    `#include <colorspace_fragment>
    vec3 surface = gl_FragColor.rgb;
    float luma = dot(surface, vec3(0.2126, 0.7152, 0.0722));
    vec3 patina = luma * (vec3(0.45, 1.34, 1.01) + luma * vec3(0.45, -0.24, -0.11))
                + vec3(0.002, 0.018, 0.012);
    gl_FragColor.rgb = mix(surface, clamp(patina, 0.0, 1.0), 0.52);`,
  );
};
