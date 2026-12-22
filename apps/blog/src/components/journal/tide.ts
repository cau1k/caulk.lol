import { camera, lanterns } from "./depth";

const between = (from: number, to: number) => from + Math.random() * (to - from);

/** The canvas travels with the landscape. Its 1536 × 1024 reference grid
 * is independent of the display size and the camera's current zoom. */
export function animateBay(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!;
  const { width, height } = canvas;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const portrait = matchMedia("(orientation: portrait)");
  const controller = new AbortController();
  const { signal } = controller;
  const stage = canvas.closest<HTMLElement>(".coast")!;
  const pan = camera(stage, signal);
  const sparks = lanterns(ctx);
  const stars = Array.from({ length: 170 }, () => ({
    x: between(45, 1500),
    y: between(10, 470),
    radius: between(0.52, 2.1),
    phase: between(0, 6),
  }));
  const waves = Array.from({ length: 410 }, () => ({
    y: between(670, 955),
    x: between(150, 1360),
    phase: between(1, 6),
    length: between(4, 33),
  }));
  let visible = false;
  let frame = 0;
  let last = 0;
  let t = 0;
  let cursor = { x: 0, y: 0, at: -4 };
  const ripples: { x: number; y: number; at: number }[] = [];

  function trace(event: PointerEvent) {
    if (!visible || motion.matches || cursor.at === t || document.querySelector("dialog[open]"))
      return;
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) * width) / rect.width;
    const y = ((event.clientY - rect.top) * height) / rect.height;
    cursor = { x, y, at: t };
    if (!sea(x, y, portrait.matches) || t - (ripples.at(-1)?.at ?? -1) < 0.16) return;
    ripples.push(cursor);
  }

  function draw(now: number) {
    frame = requestAnimationFrame(draw);
    if (now - last < 1000 / 30 - 0.7) return;
    const dt = Math.min(now - last, 80) / 1000;
    const eye = pan(dt);
    const vertical = portrait.matches;
    const eclipse = stage.dataset.eclipse === "true";
    t += dt;
    last = now;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#fff3c8";
    ctx.lineWidth = 1;
    ctx.strokeStyle = "#fcdda3";
    // Link only the stars beneath the hand. The constellation dissolves
    // when the pointer comes to rest or drifts back down to the water.
    const fade = Math.max(0, 1 - (t - cursor.at) / 1.8);
    for (const star of stars) {
      const x = star.x - eye.x * 10;
      const y = star.y - eye.y * 7;
      if (!sky(x, y, vertical)) continue;
      const pull = fade * Math.max(0, 1 - Math.hypot(x - cursor.x, y - cursor.y) / 140);
      if (pull > 0) {
        ctx.globalAlpha = pull * 0.54;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(cursor.x, cursor.y);
        ctx.stroke();
      }
      ctx.globalAlpha = Math.min(1, 0.44 + Math.sin(star.phase + t * star.radius) * 0.29 + pull);
      ctx.beginPath();
      ctx.arc(x, y, star.radius * (1 + pull), 0, Math.PI * 2);
      ctx.fill();
    }
    meteor(ctx, (t % 31) - 3, 1090);
    if (eclipse) {
      meteor(ctx, t % 3.8, 780);
      meteor(ctx, (t + 0.36) % 3.8, 610);
      meteor(ctx, (t + 1.12) % 5.7, 1390);
    }
    sparks(t, eye, stage.dataset.scene);
    ctx.fillStyle = eclipse ? "#cbe7fb" : "#ffdd92";
    for (const wave of waves) {
      if (!sea(wave.x, wave.y, vertical)) continue;
      const glow = Math.max(0, Math.cos(wave.phase * t * 0.65 + wave.x));
      ctx.globalAlpha = glow ** 4 * (stage.dataset.preview === "cache" ? 0.94 : 0.54);
      ctx.fillRect(wave.x + Math.sin(t + wave.phase) * 9, wave.y, wave.length * glow, 1.65);
    }
    while (ripples[0] && t - ripples[0].at > 1.5) ripples.shift();
    ctx.strokeStyle = "#fff4d0";
    ctx.lineWidth = 1.6;
    for (const { x, y, at } of ripples) {
      const age = t - at;
      ctx.globalAlpha = (1 - age / 1.5) ** 2;
      ctx.beginPath();
      ctx.ellipse(x, y, age * (vertical ? 145 : 77), age * 15, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function sync() {
    cancelAnimationFrame(frame);
    if (motion.matches) {
      stage.style.removeProperty("--pan");
      stage.style.removeProperty("--tilt");
      ctx.clearRect(0, 0, width, height);
    }
    if (visible && !document.hidden && !motion.matches) frame = requestAnimationFrame(draw);
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  observer.observe(canvas);
  stage.addEventListener("pointermove", trace, { signal, passive: true });
  stage.addEventListener("pointerdown", trace, { signal, passive: true });
  document.addEventListener("visibilitychange", sync, { signal });
  motion.addEventListener("change", sync, { signal });
  return () => {
    cancelAnimationFrame(frame);
    controller.abort();
    observer.disconnect();
  };
}

// Leave the printed sun, the sail, the hills and the near shore untouched.
function sky(x: number, y: number, portrait: boolean) {
  if (portrait) return y < 375 || (x > 310 && x < 830);
  return y < 360 && (x < 1200 || y < 120) && Math.hypot(x - 1030, y - 286) > 145;
}

function sea(x: number, y: number, portrait: boolean) {
  if (portrait)
    return (
      y > 681 && y < 860 && (y > 745 || (x > 310 && x < 980)) && !(y < 732 && x > 655 && x < 830)
    );
  return (
    y > 752 &&
    x > 145 &&
    x < Math.min(1180, 950 + 2.5 * (y - 752), 985 + 3 * (955 - y)) &&
    !(y < 835 && x > 715 && x < 860)
  );
}

function meteor(ctx: CanvasRenderingContext2D, flight: number, start: number) {
  if (flight < 0 || flight > 1) return;
  ctx.globalAlpha = Math.sin(flight * Math.PI);
  const x = start - flight * 315;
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
