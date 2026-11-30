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
  dispose: () => void;
};

/** Play the camera authored in Blender. The geometry and light never move,
 * so the shadow map only needs to be drawn once. The clear sky shows the site's stars. */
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
  if (!(camera instanceof PerspectiveCamera) || !clip)
    throw new Error("Missing animated footer camera");

  const renderer = new WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.domElement.className = "absolute inset-0 size-full";
  renderer.domElement.setAttribute("aria-hidden", "true");
  const { scene } = model;
  scene.add(new HemisphereLight(0xffffff, 0x8a8a8a, 1.15));
  const textures = new Set<Texture>();
  scene.traverse((object) => {
    if (object instanceof Mesh) {
      object.castShadow = true;
      object.receiveShadow = true;
      for (const material of [object.material].flat()) {
        if (!(material instanceof MeshStandardMaterial)) continue;
        if (material.map) textures.add(material.map);
        if (material.normalMap) textures.add(material.normalMap);
      }
    }
    if (object instanceof DirectionalLight) {
      // glTF stores the sun in physical units. Expose the stone for daylight
      // and move its orthographic shadow volume over the terrace.
      object.intensity = 2.3;
      object.position.set(-14, 25, 4);
      object.castShadow = true;
      Object.assign(object.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, far: 100 });
      object.shadow.camera.updateProjectionMatrix();
      object.shadow.mapSize.set(1024, 1024);
      object.shadow.normalBias = 0.035;
    }
  });
  // Preserve the etched stone grain when a stair tread recedes into the distance.
  const anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  for (const texture of textures) texture.anisotropy = anisotropy;
  const mixer = new AnimationMixer(scene);
  mixer.clipAction(clip).play();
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
    mixer.update(previous === undefined ? 0 : Math.min((time - previous) / 1000, 0.1));
    previous = time;
    renderer.render(scene, camera);
  }
  return {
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
