// The browser places Blender renders at the point of contact. Each atlas is
// 24 poses, six per row. No animation loop runs when the last note has faded.
export type Point = { x: number; y: number };
type Voice = "glass" | "harp" | "wisp" | "comet";
type Cue = Point & { at: number; voice: Voice; size: number };

function load(voice: Voice) {
  const image = new Image();
  image.src = `/media/skills/${voice}.webp`;
  return image;
}

export function enchant(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!;
  const images = {
    glass: load("glass"),
    harp: load("harp"),
    wisp: load("wisp"),
    comet: load("comet"),
  };
  const cues: Cue[] = [];
  let frame = 0;
  const resize = new ResizeObserver(() => {
    const scale = Math.min(1, 1600 / canvas.clientWidth);
    canvas.width = Math.round(canvas.clientWidth * scale);
    canvas.height = Math.round(canvas.clientHeight * scale);
  });
  resize.observe(canvas);

  function cast(point: Point, voice: Voice = "glass", size = 1, delay = 0) {
    cues.push({ ...point, at: performance.now() + delay, voice, size });
    if (cues.length > 32) cues.shift();
    if (!frame) frame = requestAnimationFrame(paint);
  }

  function paint(now: number) {
    const { width, height } = canvas;
    ctx.clearRect(0, 0, width, height);
    ctx.globalCompositeOperation = "lighter";
    for (let i = cues.length - 1; i >= 0; i--) {
      const cue = cues[i];
      const index = Math.floor(((now - cue.at) * 24) / 1000);
      if (index >= 24) {
        cues.splice(i, 1);
        continue;
      }
      const image = images[cue.voice];
      if (index < 0 || !image.naturalWidth) continue;
      const cell = image.naturalWidth / 6;
      const size = Math.min(width, height) * 0.29 * cue.size;
      ctx.drawImage(
        image,
        (index % 6) * cell,
        Math.floor(index / 6) * cell,
        cell,
        cell,
        cue.x * width - size / 2,
        cue.y * height - size / 2,
        size,
        size,
      );
    }
    frame = cues.length ? requestAnimationFrame(paint) : 0;
  }

  return {
    cast,
    shower() {
      for (let i = 0; i < 9; i++) {
        cast(
          { x: 0.12 + ((i * 0.37) % 0.83), y: 0.11 + (i % 3) * 0.056 },
          "comet",
          1.13 + (i % 4) * 0.28,
          i * 138,
        );
      }
    },
    dispose() {
      cancelAnimationFrame(frame);
      resize.disconnect();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    },
  };
}
