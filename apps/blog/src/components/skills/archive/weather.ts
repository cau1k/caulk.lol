// Blender's two sky passes have equal gates. The clouds evolve continuously,
// while each new constellation is a single exposure seen through the gap.
const frames = 40;
const pi = Math.PI;

export function weather(
  canvas: HTMLCanvasElement,
  clouds: HTMLImageElement,
  stars: HTMLImageElement,
  tall: boolean,
) {
  const ctx = canvas.getContext("2d")!;
  const width = (canvas.width = tall ? 540 : 960);
  const height = (canvas.height = tall ? 504 : 336);
  const depth = height / 0.56;
  let time = 0;
  let phase = Math.random() * 30;
  let pointer = { x: -1, y: -1 };
  let cursor = { x: -1, y: -1 };
  let following = false;
  let influence = 0;
  let pulse = { x: 0, y: 0, at: -10 };
  let painted = -1;

  // The lower banks pass the arches more slowly. Offset the phase on both
  // sides so a curl doesn't repeat symmetrically across the marble.
  const banks = tall
    ? [
        [0.24, 0.23, 0.83, 0.33],
        [0.85, 0.18, 0.73, 0.34],
        [0.07, 0.39, 0.91, 0.3],
        [0.89, 0.39, 0.74, 0.24],
      ]
    : [
        [0.27, 0.2, 0.48, 0.36],
        [0.75, 0.24, 0.46, 0.35],
        [0.15, 0.35, 0.56, 0.24],
        [0.86, 0.41, 0.59, 0.21],
        [0.52, 0.08, 0.54, 0.18],
      ];
  function position(x: number, y: number) {
    const rect = canvas.getBoundingClientRect();
    return { x: (x - rect.x) / rect.width, y: ((y - rect.y) * 0.56) / rect.height };
  }

  function show(image: HTMLImageElement, index: number, size: number, strength: number) {
    const i = Math.floor(index);
    const t = index - i;
    function layer(f: number, gain: number) {
      ctx.globalAlpha = Math.min(1, gain);
      ctx.drawImage(
        image,
        (f % 8) * 448,
        Math.floor(f / 8) * 192,
        448,
        192,
        -size / 2,
        (-size * 3) / 14,
        size,
        (size * 3) / 7,
      );
    }
    layer(i, strength * (1 - t));
    layer((i + 1) % frames, strength * t);
  }

  function paint(dt: number, wind: number) {
    time += dt;
    phase += dt * (0.52 + wind * 0.48);
    const age = time - pulse.at;
    if (time - painted < 1 / (age < 4 ? 30 : 20)) return false;
    const ease = 1 - Math.exp(-(time - painted) * 4);
    painted = time;
    influence += (Number(following) - influence) * ease;
    cursor.x += (pointer.x - cursor.x) * ease;
    cursor.y += (pointer.y - cursor.y) * ease;
    ctx.clearRect(0, 0, width, height);
    ctx.globalCompositeOperation = "lighter";
    banks.forEach(([cx, cy, size, gain], i) => {
      const beat = phase * (i < 2 ? 0.24 : 0.15) + i * 4.43;
      const dx = cx - cursor.x,
        dy = cy - cursor.y;
      const near = influence * Math.exp(-19 * (dx * dx + dy * dy));
      const front = Math.hypot(cx - pulse.x, cy - pulse.y);
      const ripple = Math.max(0, age - front * 1.25);
      const wave = Math.sin(pi * Math.min(1, ripple / 3.7)) ** 2;
      const flash = Math.exp(-7 * (ripple - 0.61) ** 2);
      const x =
        cx + 0.046 * Math.sin(beat) + dx * near * 0.43 + Math.sign(cx - pulse.x) * wave * 0.068;
      const y = cy + 0.016 * Math.cos(beat * 1.58) + dy * near * 0.35 + wave * 0.043;
      ctx.save();
      ctx.translate(width * x, depth * y);
      ctx.rotate(0.11 * Math.sin(beat * 0.81) + (i % 2 ? 0.07 : -0.08));
      ctx.scale(i % 2 ? -1 : 1, 0.77 + 0.08 * Math.cos(beat));
      show(
        clouds,
        (phase * (2.55 + i * 0.39) + i * 11.53) % frames,
        width * size,
        gain + near * 0.13 + flash * 0.33,
      );
      ctx.restore();
    });
    if (age < 3.8) {
      ctx.save();
      ctx.translate(pulse.x * width, pulse.y * depth);
      show(stars, (age / 3.8) * frames, width * (tall ? 0.51 : 0.24), 0.96);
      ctx.restore();
    }
    return true;
  }
  return {
    paint,
    follow(x: number, y: number) {
      pointer = position(x, y);
      if (!following) cursor = { ...pointer };
      following = true;
    },
    release() {
      following = false;
    },
    part(x: number, y: number) {
      const hit = position(x, y);
      const right = hit.x > 0.5;
      pulse = {
        x: right ? Math.min(0.81, Math.max(0.72, hit.x)) : Math.max(0.2, Math.min(0.3, hit.x)),
        y: tall ? (right ? 0.174 : 0.266) : Math.min(0.31, Math.max(0.197, hit.y)),
        at: time,
      };
    },
  };
}
