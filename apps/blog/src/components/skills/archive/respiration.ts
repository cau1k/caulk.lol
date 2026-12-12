// Read the actual Blender deformations in order. Change the depth, timing
// and end-of-breath pause independently on each excursion. The first breath
// starts under way so a quiet visitor immediately catches the shoulder rising.
function breath() {
  const sigh = Math.random() < 0.16;
  const rise = 1.28 + Math.random() * 0.62 + (sigh ? 0.5 : 0);
  const fall = 1.94 + Math.random() * 0.85 + (sigh ? 0.48 : 0);
  const end = rise + fall + 0.14 + Math.random() * 0.56;
  return { rise, fall, end, depth: sigh ? 1 : 0.63 + Math.random() * 0.28 };
}

export function respiration() {
  let cycle = breath();
  let elapsed = cycle.rise * 0.26;
  let fold = Math.random();
  let wind = 0.66;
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
      // Blender supplies the easing as well as the positions in the atlas.
      const ribs =
        depth * Math.max(0, elapsed < rise ? elapsed / rise : 1 - (elapsed - rise) / fall);
      remaining -= dt;
      if (remaining <= 0) {
        remaining = 0.9 + Math.random() * 3.6;
        target = 0.14 + Math.random() ** 1.4 * 1.17;
      }
      // A small drag on the hanging cloth follows the lift at its clasp.
      gust *= Math.exp(-1.56 * dt);
      wind += (target + gust + ribs * 0.23 - wind) * (1 - Math.exp(-dt * 1.5));
      fold = (fold + dt * (0.056 + 0.119 * wind)) % 1;
      return { ribs, fold, wind };
    },
  };
}
