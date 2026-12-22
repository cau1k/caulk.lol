const between = (from: number, to: number) => from + Math.random() * (to - from);

/** The plate is 1536 × 1024. Work in its native pixels so the glints stay
 * between the headland and the rocks, even when the right edge is cropped. */
export function animateBay(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!;
  const { width, height } = canvas;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const controller = new AbortController();
  const { signal } = controller;
  const stars = Array.from({ length: 90 }, () => ({
    x: between(610, 1410),
    y: between(20, 476),
    radius: between(0.55, 2.1),
    phase: between(0, 6),
  })).filter(({ x, y }) => (x < 1130 || y < 120) && Math.hypot(x - 968, y - 289) > 90);
  const waves = Array.from({ length: 170 }, () => {
    const y = between(790, 965);
    const shore = Math.min(1180, 842 + 3.3 * (y - 790), 1010 + 2.6 * (950 - y));
    return { x: between(666, shore), y, phase: between(1, 6), length: between(3, 38) };
  }).filter(({ x, y }) => x > 776 || y > 846 || x < 634);
  let visible = false;
  let frame = 0;
  let last = 0;
  let t = 0;
  const ripples: { x: number; y: number; at: number }[] = [];

  function ripple(event: PointerEvent) {
    if (!visible || motion.matches || t - (ripples.at(-1)?.at ?? -1) < 0.23) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) * width) / rect.width;
    const y = ((event.clientY - rect.top) * height) / rect.height;
    if (y < 846 || y > 960 || x < 666 || x > 1060) return;
    ripples.push({ x, y, at: t });
  }

  function draw(now: number) {
    frame = requestAnimationFrame(draw);
    if (now - last < 1000 / 30) return;
    t += Math.min(now - last, 80) / 1000;
    last = now;
    ctx.clearRect(0, 0, width, height);
    const night = document.documentElement.classList.contains("dark");
    ctx.fillStyle = "#fff3c8";
    if (night) {
      for (const star of stars) {
        ctx.globalAlpha = 0.56 + Math.sin(star.phase + t * star.radius) * 0.34;
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      // A little travelling light in the clear sky, once every half-minute.
      const flight = (t % 31) - 3;
      if (flight >= 0 && flight < 1) {
        ctx.globalAlpha = Math.sin(flight * Math.PI);
        const x = 1090 - flight * 315;
        const y = 42 + flight * 146;
        const tail = ctx.createLinearGradient(x, y, x + 88, y - 41);
        tail.addColorStop(0, "#fff6e4");
        tail.addColorStop(1, "transparent");
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 88, y - 41);
        ctx.strokeStyle = tail;
        ctx.lineWidth = 1.9;
        ctx.stroke();
      }
    }
    ctx.fillStyle = night ? "#ffdd92" : "#fffaf2";
    for (const wave of waves) {
      const glow = Math.max(0, Math.cos(wave.phase * t * 0.65 + wave.x));
      ctx.globalAlpha = glow ** 4 * (night ? 0.65 : 0.94);
      ctx.fillRect(wave.x + Math.sin(t + wave.phase) * 9, wave.y, wave.length * glow, 1.8);
    }
    while (ripples[0] && t - ripples[0].at > 1.5) ripples.shift();
    ctx.strokeStyle = "#fff4d0";
    ctx.lineWidth = 1.6;
    for (const { x, y, at } of ripples) {
      const age = t - at;
      ctx.globalAlpha = (1 - age / 1.5) ** 2;
      ctx.beginPath();
      ctx.ellipse(x, y, age * 77, age * 16, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function sync() {
    cancelAnimationFrame(frame);
    if (motion.matches) ctx.clearRect(0, 0, width, height);
    if (visible && !document.hidden && !motion.matches) frame = requestAnimationFrame(draw);
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  observer.observe(canvas);
  window.addEventListener("pointermove", ripple, { signal, passive: true });
  document.addEventListener("visibilitychange", sync, { signal });
  motion.addEventListener("change", sync, { signal });
  return () => {
    cancelAnimationFrame(frame);
    controller.abort();
    observer.disconnect();
  };
}
