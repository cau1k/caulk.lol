const width = 1586;
const height = 992;
const random = (from: number, to: number) => from + Math.random() * (to - from);

/** Dust, valley fog, light on water and forked lightning live above the static
 * etching. Their coordinates are local to the print, even on a cropped phone. */
export function watchSky(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!;
  const stage = canvas.parentElement!;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const controller = new AbortController();
  const { signal } = controller;
  const fog = mist();
  const ash = Array.from({ length: 99 }, () => ({
    x: random(0, width),
    y: random(0, height),
    z: random(0.3, 1),
    phase: random(0, 6),
  }));
  const ripples = Array.from({ length: 135 }, () => ({
    x: random(550, 900),
    y: random(832, 972),
    phase: random(0, 8),
    span: random(5, 45),
  }));
  const rain = Array.from({ length: 460 }, () => [
    random(0, width),
    random(0, height),
    random(0, 1),
  ]);
  const aim = { x: 0, y: 0 };
  let x = 0,
    y = 0,
    frame = 0,
    last = 0,
    t = 0,
    visible = false;
  let hit = -100;
  let bolt = new Path2D();

  function update(now: number) {
    frame = requestAnimationFrame(update);
    if (now - last < 1000 / 32) return;
    t += Math.min(60, now - last) * 0.001;
    last = now;
    ctx.clearRect(0, 0, width, height);
    x += (aim.x - x) * 0.065;
    y += (aim.y - y) * 0.065;
    stage.style.setProperty("--x", String(x));
    stage.style.setProperty("--y", String(y));

    const elapsed = t - hit;
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 5; i++) {
      const drift = Math.sin(t * 0.09 + i * 2.3);
      ctx.globalAlpha = 0.23 + 0.09 * Math.sin(i + t * 0.29);
      ctx.drawImage(fog, 250 + i * 185 + drift * 140 + x * 25, 493 + i * 59 + y * 18, 790, 128);
    }
    for (const r of ripples) {
      ctx.fillStyle = "#da3924";
      ctx.globalAlpha = Math.max(0, Math.cos(r.phase * t * 0.54 + r.x)) ** 3 * 0.37;
      ctx.fillRect(r.x + Math.sin(t * 1.6 + r.phase) * 6, r.y, r.span, 0.65 + r.phase / 12);
    }
    for (const [u, v, radius] of [
      [1190, 276, 22],
      [1284, 429, 23],
      [1116, 295, 15],
      [1125, 271, 11],
    ]) {
      ctx.globalAlpha = 0.36 + 0.18 * Math.sin(t * 3 + v) + 0.09 * Math.sin(t * 8 + u);
      glow(ctx, u, v, radius, "#fc4025");
    }

    for (const a of ash) {
      const px =
        (a.x + t * 11 * a.z + Math.sin(t * 0.58 + a.phase) * 22 + x * a.z * 12 + width) % width;
      const py = height - ((a.y + t * 22 * a.z + 10 * Math.sin(a.x + t * 0.44) + height) % height);
      ctx.globalAlpha = (0.5 + 0.43 * Math.sin(t * 0.87 + a.phase)) * a.z;
      glow(ctx, px, py, 5 * a.z, "#9b2112");
      ctx.fillStyle = a.z > 0.74 ? "#ff6c3f" : "#f0bea0";
      ctx.fillRect(px - 0.6, py - 1, 1.6 * a.z, 2.9 * a.z);
    }

    if (elapsed < 9) {
      if (elapsed < 1) {
        const flash = Math.exp(-elapsed * 5) + 0.5 * Math.exp(-Math.abs(elapsed - 0.26) * 22);
        ctx.globalAlpha = flash * 0.74;
        glow(ctx, 1168, 115, 490, "#eee2ca");
        ctx.strokeStyle = "#fff4e7";
        ctx.shadowBlur = 14;
        ctx.shadowColor = "white";
        ctx.lineWidth = 2.2;
        ctx.stroke(bolt);
        ctx.shadowBlur = 0;
      }
      ctx.beginPath();
      for (const [u, v, z] of rain) {
        const rx = (u - elapsed * 115 * z + width) % width;
        const ry = (v + elapsed * (530 + z * 650)) % height;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - z * 2, ry + 5 + z * 15);
      }
      ctx.globalAlpha = Math.min(1, elapsed * 3, (9 - elapsed) / 5) * 0.26;
      ctx.lineWidth = 0.9;
      ctx.strokeStyle = "#e5dccf";
      ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  }

  function sync() {
    cancelAnimationFrame(frame);
    if (reduce.matches) {
      ctx.clearRect(0, 0, width, height);
      stage.style.removeProperty("--x");
      stage.style.removeProperty("--y");
    }
    if (visible && !document.hidden && !reduce.matches) frame = requestAnimationFrame(update);
  }

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  observer.observe(canvas);
  reduce.addEventListener("change", sync, { signal });
  document.addEventListener("visibilitychange", sync, { signal });
  window.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "mouse" || !visible || reduce.matches) return;
      aim.x = (e.clientX / innerWidth - 0.5) * 2;
      aim.y = (e.clientY / innerHeight - 0.5) * 2;
    },
    { signal },
  );

  return {
    thunder() {
      if (t - hit < 1.5) return;
      hit = t;
      bolt = new Path2D();
      const direction = Math.random() < 0.5 ? -1 : 1;
      let u = 1168;
      bolt.moveTo(u, 117);
      for (let v = 113; v >= -20; v -= random(1, 6)) {
        u += random(-6, 12) * direction;
        bolt.lineTo(u, v);
        if (Math.random() > 0.86) {
          let side = u;
          for (let j = 1; j < 13; j++) bolt.lineTo((side += random(-9, 2) * direction), v - j * 3);
          bolt.moveTo(u, v);
        }
      }
    },
    stop() {
      controller.abort();
      observer.disconnect();
      cancelAnimationFrame(frame);
    },
  };
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  const wash = ctx.createRadialGradient(x, y, 0, x, y, r);
  wash.addColorStop(0, color);
  wash.addColorStop(1, "transparent");
  ctx.fillStyle = wash;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
}

function mist() {
  const strip = document.createElement("canvas");
  strip.width = 600;
  strip.height = 150;
  const ctx = strip.getContext("2d")!;
  for (let i = 0; i < 125; i++) {
    const x = random(65, 535);
    ctx.globalAlpha = 0.13 * Math.sin((Math.PI * x) / 600);
    glow(ctx, x, random(54, 96), random(6, 51), "#ccbda9");
  }
  return strip;
}
