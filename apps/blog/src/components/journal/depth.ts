// Three independent planes. The observer is just above the water. The boat is
// much closer than the mountains, and the olive branch is within arm's reach.
export function camera(plate: HTMLElement, signal: AbortSignal) {
  let x = 0;
  let y = 0;
  let targetX = 0;
  let targetY = 0;
  function aim(event: PointerEvent) {
    if (event.pointerType !== "mouse") return;
    targetX = event.clientX / window.innerWidth - 0.5;
    targetY = event.clientY / window.innerHeight - 0.5;
  }
  window.addEventListener("pointermove", aim, { signal, passive: true });
  document.documentElement.addEventListener(
    "pointerleave",
    () => {
      targetX = targetY = 0;
    },
    { signal },
  );

  return function pan(delta: number) {
    const previousX = x;
    const previousY = y;
    const weight = 1 - Math.exp(-delta * 5);
    x += (targetX - x) * weight;
    y += (targetY - y) * weight;
    if (x.toFixed(3) !== previousX.toFixed(3)) plate.style.setProperty("--pan", x.toFixed(3));
    if (y.toFixed(3) !== previousY.toFixed(3)) plate.style.setProperty("--tilt", y.toFixed(3));
    return { x, y };
  };
}

// Project the drifting motes at different distances from the reader. The few
// that pass close to the lens move faster and fall out of focus.
export function lanterns(ctx: CanvasRenderingContext2D) {
  const flecks = Array.from({ length: 75 }, () => ({
    phase: Math.random(),
    drift: Math.random() * Math.PI * 2,
    x: Math.random() * 1536,
    y: 510 + Math.random() * 530,
    z: 0.46 + Math.random() * 2.2,
  }));
  const lamp = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  lamp.addColorStop(0, "#ffffce");
  lamp.addColorStop(0.18, "#ffac42");
  lamp.addColorStop(0.43, "#fd691a63");
  lamp.addColorStop(1, "#ff400000");

  return (t: number, eye: { x: number; y: number }, scene: string | undefined) => {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = lamp;
    for (const mote of flecks) {
      const progress = (mote.phase + t / (8 + mote.z * 5)) % 1;
      const wind = Math.sin(t * 0.69 + mote.drift);
      const x = mote.x + (wind * 22 - progress * 44 - eye.x * 72) / mote.z;
      const y = mote.y - (progress * 134 + eye.y * 48) / mote.z;
      const r = 4 / mote.z;
      ctx.globalAlpha = Math.sin(progress * Math.PI) ** 2 * (scene === "bay" ? 0.46 : 0.88);
      ctx.setTransform(r, 0, 0, r, x, y);
      ctx.fillRect(-1, -1, 2, 2);
    }
    ctx.restore();
  };
}
