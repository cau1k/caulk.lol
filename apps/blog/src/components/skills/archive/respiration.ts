// The Blender strip is evenly spaced from rest to a small expansion
// under the wool. Choose a new extent and timing for each breath.
function breath() {
  const rise = 1.95 + Math.random() * 0.62;
  const fall = 2.85 + Math.random() * 0.92;
  const end = rise + fall + 0.36 + Math.random() * 0.68;
  return { rise, fall, end, depth: 0.58 + Math.random() * 0.32 };
}

export function respiration() {
  let cycle = breath();
  let elapsed = cycle.rise * 0.22;
  let fold = Math.random();
  let wind = 0.45;
  let target = 0.5;
  let remaining = 0;
  let gust = 0;
  return {
    stir(force: number) {
      gust = Math.max(gust, force);
    },
    advance(dt: number) {
      elapsed += dt;
      if (elapsed >= cycle.end) {
        elapsed -= cycle.end;
        cycle = breath();
      }
      const { rise, fall, depth } = cycle;
      // A half-cosine on each side leaves the ribs at zero velocity
      // through the crest, the longer release and the resting pause.
      const phase = elapsed < rise ? elapsed / rise : Math.max(0, 1 - (elapsed - rise) / fall);
      const ribs = depth * (0.5 - 0.5 * Math.cos(Math.PI * phase));
      remaining -= dt;
      if (remaining <= 0) {
        remaining = 2.1 + Math.random() * 4.2;
        target = 0.16 + Math.random() ** 1.4 * 0.78;
      }
      // The hanging wool catches gusts independently of the clasp.
      gust *= Math.exp(-1.18 * dt);
      wind += (target + gust - wind) * (1 - Math.exp(-dt * 0.95));
      fold = (fold + dt * (0.035 + 0.08 * wind)) % 1;
      return { ribs, fold, wind };
    },
  };
}
