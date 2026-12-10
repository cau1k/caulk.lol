import { CanvasTexture, Group, NearestFilter, Sprite, SpriteMaterial } from "three";

/** A pocket of shadow and two stepped glints keep a relic legible when it passes
 * across Jupiter's bright armor. The actual mesh remains in front of the haze. */
export function makeNimbus(index: number) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 64;
  const ctx = tile.getContext("2d");
  if (!ctx) throw new Error("Could not paint relic light");
  const aura = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
  aura.addColorStop(0, "#111125df");
  aura.addColorStop(0.39, "#14152db8");
  aura.addColorStop(0.59, index === 0 ? "#469c9e66" : "#a4805366");
  aura.addColorStop(1, "#21203100");
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, 64, 64);
  const map = new CanvasTexture(tile);
  map.magFilter = NearestFilter;
  const group = new Group();
  const halo = new Sprite(new SpriteMaterial({ map, transparent: true, depthWrite: false }));
  halo.position.z = -0.4;
  halo.scale.setScalar(2.12);
  group.add(halo);
  const star = document.createElement("canvas");
  star.width = star.height = 9;
  const brush = star.getContext("2d");
  if (!brush) throw new Error("Could not paint relic glints");
  brush.fillStyle = index === 0 ? "#abfff1" : "#ffd49a";
  brush.fillRect(4, 0, 1, 9);
  brush.fillRect(1, 4, 7, 1);
  brush.fillRect(3, 3, 3, 3);
  brush.fillStyle = "#fff9e3";
  brush.fillRect(4, 3, 1, 3);
  const sparkle = new CanvasTexture(star);
  sparkle.magFilter = NearestFilter;
  const glints = [-1, 1].map(() => {
    const sprite = new Sprite(
      new SpriteMaterial({ map: sparkle, transparent: true, depthWrite: false }),
    );
    group.add(sprite);
    return sprite;
  });
  function frame(time: number, focus: number) {
    glints.forEach((sprite, i) => {
      const phase = time * 1.8 + i * Math.PI + index;
      const pulse = Math.max(0, Math.sin(phase)) ** 3;
      sprite.position.set(
        i ? -0.43 : 0.39,
        (i ? -0.28 : 0.37) + Math.sin(phase * 0.73) * 0.07,
        0.26,
      );
      sprite.scale.setScalar(0.06 + (0.21 + focus * 0.12) * pulse);
      sprite.material.opacity = 0.18 + pulse * 0.82;
    });
  }
  function dispose() {
    map.dispose();
    sparkle.dispose();
  }
  return { group, frame, dispose };
}
