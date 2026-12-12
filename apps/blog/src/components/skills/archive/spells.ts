// All coordinates are fractions of the visible stage. Keep the simulation on
// its own pixel grid so spells cost the same on a phone and a retina display.
export type Point = { x: number; y: number };
type Flare = Point & { born: number; size: number; color: string; from: Point };
type Particle = Point & { vx: number; vy: number; born: number; color: string; life: number };

export function enchant(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!;
  const dust = Array.from({ length: 85 }, () => ({
    x: Math.random(),
    y: Math.random(),
    speed: Math.random() + 0.45,
  }));
  const sparks: Particle[] = [];
  const spells: Flare[] = [];
  let frame = 0;
  let last = 0;
  let width = 0;
  let height = 0;
  let comet = -5000;
  let pointer: Point | null = null;
  const resize = new ResizeObserver(() => {
    const scale = Math.min(0.65, 860 / canvas.clientWidth);
    width = canvas.width = Math.round(canvas.clientWidth * scale);
    height = canvas.height = Math.round(canvas.clientHeight * scale);
  });
  resize.observe(canvas);

  function star(x: number, y: number, r: number, color: string, opacity: number) {
    ctx.globalAlpha = opacity;
    ctx.fillStyle = color;
    const a = Math.round(x),
      b = Math.round(y);
    ctx.fillRect(a - r, b, r * 2 + 1, 1);
    ctx.fillRect(a, b - r, 1, r * 2 + 1);
    if (r > 2) ctx.fillRect(a - 1, b - 1, 3, 3);
  }

  function cast(point: Point, color = "#85fff7", size = 1, source?: Point) {
    const born = performance.now();
    const prev = spells.at(-1);
    const from = source ?? (prev && born - prev.born < 440 ? prev : { x: 0.5, y: 0.51 });
    spells.push({ ...point, from: { x: from.x, y: from.y }, born, size, color });
    if (spells.length > 16) spells.shift();
    for (let i = 0; i < 20 * size; i++) {
      const theta = Math.random() * Math.PI * 2;
      const speed = Math.random() * 0.23 * size;
      sparks.push({
        ...point,
        born,
        color: i % 3 ? color : "#ffe89f",
        life: 0.36 + Math.random() * 0.65,
        vx: Math.cos(theta) * speed,
        vy: Math.sin(theta) * speed - 0.11,
      });
    }
    if (sparks.length > 340) sparks.splice(0, sparks.length - 340);
  }

  function paint(now: number) {
    frame = requestAnimationFrame(paint);
    if (now - last < 1000 / 45) return;
    last = now;
    ctx.clearRect(0, 0, width, height);
    const t = now / 1000;
    ctx.globalCompositeOperation = "lighter";
    for (const d of dust) {
      const x = d.x + Math.sin(t * d.speed + d.y * 8) * 0.022;
      const y = 1 - ((d.y + t * 0.028 * d.speed) % 1);
      const light =
        (0.55 + 0.45 * Math.sin(t * 2 * d.speed + d.x * 222)) * (y > 0.61 ? 0.34 : 0.88);
      star(x * width, y * height, light > 0.82 ? 2 : 0, d.speed > 1 ? "#affefa" : "#ffd084", light);
    }
    // The little sparks above the pages travel against gravity.
    for (let n = 0; n < 24; n++) {
      const age = (t * 0.38 + n / 24) % 1;
      const x = 0.497 + Math.sin(n * 11 + age * 2) * 0.075 * (1 - age * 0.45);
      star(
        x * width,
        (0.535 - age * 0.14) * height,
        n % 6 === 0 ? 2 : 0,
        n % 3 ? "#83fff8" : "#ffd375",
        Math.sin(age * Math.PI) * 0.87,
      );
    }
    if (pointer) star(pointer.x * width, pointer.y * height, 3, "#ffe69d", 0.85);
    for (let i = 0; i < 11; i++) {
      const age = (now - comet - i * 132) / 850;
      if (age < 0 || age > 1) continue;
      for (let k = 0; k <= 32; k++) {
        const p = age - k * 0.0045;
        star(
          (0.93 - ((i * 0.173) % 0.53) - p * 0.38) * width,
          (0.015 + p * 0.45) * height,
          k === 0 ? 4 : 0,
          i % 2 ? "#fff2c9" : "#6adfff",
          (1 - k / 32) * Math.sin(age * Math.PI),
        );
      }
    }
    for (let i = spells.length - 1; i >= 0; i--) {
      const s = spells[i];
      const a = (now - s.born) / 870;
      if (a >= 1) {
        spells.splice(i, 1);
        continue;
      }
      const x = s.x * width,
        y = s.y * height;
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = (1 - a) ** 2 * 0.85;
      ctx.beginPath();
      ctx.moveTo(s.from.x * width, s.from.y * height);
      ctx.quadraticCurveTo(
        (s.from.x * width + x) / 2,
        (s.from.y * height + y) / 2 - 28 * (1 - a),
        x,
        y,
      );
      ctx.stroke();
      for (let j = 0; j < 2; j++) {
        ctx.beginPath();
        const r = (7 + Math.sqrt(a) * 44) * s.size;
        for (let k = 0; k < 9; k++) {
          const angle = (k * Math.PI) / 4 + (j ? -a : a);
          ctx.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
        }
        ctx.stroke();
      }
      star(x, y, Math.ceil(7 * (1 - a)), s.color, 1 - a);
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      const age = (now - s.born) / 1000;
      if (age > s.life) {
        sparks.splice(i, 1);
        continue;
      }
      star(
        s.x * width + age * s.vx * height,
        (s.y + age * s.vy + age * age * 0.23) * height,
        i % 5 === 0 ? 1 : 0,
        s.color,
        1 - age / s.life,
      );
    }
  }
  frame = requestAnimationFrame(paint);
  return {
    cast,
    point: (next: Point | null) => {
      pointer = next;
    },
    shower: () => {
      comet = performance.now();
    },
    dispose: () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
    },
  };
}
