import motion from "./fold.json";
import { print } from "./print";

/** The same Blender lift starts at a different place for every book. Use
 * the on-screen binding as the origin, even after scrolling a long shelf. */
export function lift(book: HTMLElement, from: DOMRect) {
  const dest = book.getBoundingClientRect();
  const dx = from.x + from.width / 2 - dest.x - dest.width / 2;
  const dy = from.y + from.height * 0.35 - dest.y - dest.height / 2;
  const ratio = (1.62 * from.width) / dest.width;
  book.animate(
    motion.lift.map(([travel, pitch, bank]) => {
      const t = 1 - travel;
      return {
        transform: `translate(${dx * t}px,${dy * t}px) rotateX(${pitch}rad) rotateZ(${bank}rad) scale(${1 - t * (1 - ratio)})`,
      };
    }),
    { duration: 730 },
  );
}

export function illuminate(book: HTMLElement, delay: number) {
  const letters = book.querySelectorAll<HTMLElement>(".frontispiece h2 span");
  const window = book.querySelector(".folio-window")!;
  window.animate([{ opacity: 0 }, { opacity: 1 }], {
    duration: 310,
    delay: delay * 0.46,
    fill: "backwards",
  });
  const seal = book.querySelector(".impression")!;
  seal.animate(
    [
      { opacity: 0, transform: "translateY(-8%) scale(1.19)" },
      { opacity: 1, transform: "none" },
    ],
    { duration: 450, delay: delay * 0.65, fill: "backwards", easing: "cubic-bezier(.3,.9,.2,1)" },
  );
  const track = motion.ink.map(([x, y, spin, k], i) => ({
    opacity: Math.min(i / 5, 1),
    transform: `translate(${x}em,${y}em) rotate(${spin}rad) scale(${k})`,
    filter: `blur(${Math.max(0, 6 - i)}px)`,
  }));
  letters.forEach((letter, index) => {
    const offset = delay + index * 54;
    letter.animate(track, { duration: 730, delay: offset, fill: "backwards" });
    // The glint crosses the letter just after it resolves, like wet ink.
    letter.animate(
      [
        { color: "#c28324", textShadow: "0 0 .22em #d69136" },
        {
          color: "#b12c17",
          textShadow: ".024em .04em #54270b, -.035em -.02em #fcda65",
          offset: 0.32,
        },
        { color: getComputedStyle(letter).color, textShadow: getComputedStyle(letter).textShadow },
      ],
      { duration: 830, delay: offset },
    );
    letter.onpointerenter = () => {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      // A small wave travels into the neighbouring sorts, in both directions.
      for (const i of [index - 1, index, index + 1]) {
        const glyph = letters[i];
        if (!glyph || glyph.getAnimations().length) continue;
        const start = i === index ? 6 : 11;
        glyph.animate([{ transform: "none" }, ...track.slice(start)], {
          duration: 470,
          delay: i === index ? 0 : 42,
        });
      }
    };
  });
}

type Point = { x: number; y: number };

/** Print the two faces that travel. The real document is already on the
 * destination spread, so selecting text or turning again never has to wait. */
export function turnLeaf(
  book: HTMLElement,
  canvas: HTMLCanvasElement,
  doc: HTMLElement,
  image: HTMLImageElement,
  forward: boolean,
  previous: number,
  next: number,
) {
  const bounds = book.getBoundingClientRect();
  const single = getComputedStyle(doc).columnCount === "1";
  const centre = single ? 0 : bounds.width / 2;
  const width = (bounds.width * (single ? 2 : 1) * 1.395) / 3.08;
  const height = bounds.height * 0.875;
  const y = bounds.height * 0.055;
  const capture = (left: boolean) => print(doc, image, bounds, centre, width, height, y, left);
  doc.style.setProperty("--index", String(previous));
  const old = capture(!single && !forward);
  const resting = single ? null : capture(forward);
  doc.style.setProperty("--index", String(next));
  const upcoming = single && forward ? null : capture(!single && forward);
  const density = Math.min(devicePixelRatio, 1.6);
  canvas.width = Math.round(bounds.width * density);
  canvas.height = Math.round(bounds.height * density);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(density, density);
  const span = motion.paper.length - 1;
  const start = performance.now();
  let frame = 0;
  function cancel() {
    cancelAnimationFrame(frame);
    ctx.clearRect(0, 0, bounds.width, bounds.height);
  }
  function draw(now: number) {
    const t = Math.max(0, Math.min(1, (now - start) / (single ? 500 : 760)));
    cancel();
    if (t >= 1) return;
    // On a handset the other half of the binding is just beyond the bezel.
    const progress = single ? (forward ? t : 1 - t) * 0.6 : forward ? t : 1 - t;
    const at = span * progress;
    const lower = Math.min(span - 1, Math.floor(at));
    const mix = at - lower;
    const coords = motion.paper[lower].map((v, i) => v + (motion.paper[lower + 1][i] - v) * mix);
    const points: Point[] = [];
    for (let i = 0; i < coords.length; i += 2)
      points.push({
        x: centre + (coords[i] * width) / 1000,
        y: y + (coords[i + 1] * height) / 1000,
      });
    if (resting && t < 0.5) {
      ctx.drawImage(resting, forward ? centre - width : centre, y, width, height);
    }
    const face = single ? (forward ? old : upcoming) : t < 0.5 ? old : upcoming;
    if (face) project(ctx, face, points, progress);
    frame = requestAnimationFrame(draw);
  }
  draw(start);
  return cancel;
}

// Subdivide each quad of the projected Blender mesh into two affine triangles.
// The small overdraw along their shared edges prevents subpixel white seams.
function project(
  ctx: CanvasRenderingContext2D,
  ink: HTMLCanvasElement,
  points: Point[],
  progress: number,
) {
  const { cols, rows } = motion;
  const sw = ink.width / cols;
  const sh = ink.height / rows;
  const flip = progress > 0.5;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const base = j * (cols + 1) + i;
      const a = points[base],
        b = points[base + 1],
        c = points[base + cols + 1],
        d = points[base + cols + 2];
      const x = flip ? (cols - i) * sw : i * sw;
      const w = flip ? -sw : sw;
      const y = j * sh;
      triangle(ctx, ink, a, b, c, x, y, w, sh);
      triangle(ctx, ink, d, c, b, x + w, y + sh, -w, -sh);
    }
  }
  const amount = Math.sin(progress * Math.PI);
  if (amount < 0.04) return;
  const path = new Path2D();
  const edge = (i: number) => path.lineTo(points[i].x, points[i].y);
  for (let i = 0; i < cols; i++) edge(i);
  for (let j = 0; j < rows; j++) edge(j * (cols + 1) + cols);
  for (let i = cols; i > 0; i--) edge(rows * (cols + 1) + i);
  for (let j = rows; j > 0; j--) edge(j * (cols + 1));
  path.closePath();
  const light = ctx.createLinearGradient(points[0].x, 0, points[cols].x, 0);
  light.addColorStop(0, `rgba(37,11,4,${amount * 0.4})`);
  light.addColorStop(0.52, `rgba(255,241,198,${amount * 0.34})`);
  light.addColorStop(1, `rgba(94,35,16,${amount * 0.21})`);
  ctx.fillStyle = light;
  ctx.fill(path);
  ctx.strokeStyle = "#90612795";
  ctx.stroke(path);
}

function triangle(
  ctx: CanvasRenderingContext2D,
  ink: HTMLCanvasElement,
  a: Point,
  b: Point,
  c: Point,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  ctx.save();
  ctx.transform((b.x - a.x) / w, (b.y - a.y) / w, (c.x - a.x) / h, (c.y - a.y) / h, a.x, a.y);
  ctx.beginPath();
  ctx.moveTo(-Math.sign(w), -Math.sign(h));
  ctx.lineTo(w + 2 * Math.sign(w), -Math.sign(h));
  ctx.lineTo(-Math.sign(w), h + 2 * Math.sign(h));
  ctx.clip();
  const u = Math.min(x, x + w) - 2;
  const v = Math.min(y, y + h) - 2;
  const width = Math.abs(w) + 4;
  const height = Math.abs(h) + 4;
  ctx.drawImage(ink, u, v, width, height, u - x, v - y, width, height);
  ctx.restore();
}
