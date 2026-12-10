import type { Vector3 } from "three";

export type ScreenPoint = { x: number; y: number };
export type StrikeTarget = ScreenPoint & {
  onActor?: boolean;
  returnAfter?: number;
  contact?: (world: Vector3) => Vector3;
};

// Traced at 340px tall on each of the two authored stills. The gap inside the
// raised arms and the space between the crown and its halo remain sky.
const tall = {
  width: 157,
  chest: [83, 142],
  outline:
    "M59 70L69 78L72 65L83 69L89 58L104 79L107 98L100 124L115 129L130 139L139 124L143 112L155 110L151 132L140 145L120 151L137 191L105 184L104 207L60 208L63 185L20 187L37 161L4 180L36 143L20 145L16 127L18 109L25 96L32 96L38 115L30 124L29 132L45 129L66 123L66 113L61 100Z",
};
const wide = {
  width: 543,
  chest: [290, 152],
  outline:
    "M262 65L279 49L287 30L292 59L307 29L326 49L336 76L334 106L320 122L342 134L359 147L366 141L361 119L357 111L359 95L368 90L375 92L386 89L392 98L386 119L385 150L381 169L357 172L379 230L330 220L316 269L245 278L244 228L166 238L181 214L127 220L162 174L205 147L173 155L166 141L168 116L169 91L177 73L194 63L208 79L206 98L192 113L195 135L220 126L258 124L282 117L271 110Z",
};

/** Undo the centered object-fit: cover crop before testing the painted silhouette. */
export function posterImpact(image: HTMLImageElement, point: ScreenPoint | null): StrikeTarget {
  const pose = image.currentSrc.endsWith("idol-tall.webp") ? tall : wide;
  const { width, height } = image.getBoundingClientRect();
  const scale = Math.max(width / pose.width, height / 340);
  const left = (width - scale * pose.width) / 2;
  const top = (height - scale * 340) / 2;
  if (!point)
    return {
      x: (left + pose.chest[0] * scale) / width,
      y: 1 - (top + pose.chest[1] * scale) / height,
      onActor: true,
    };
  const paint = document.createElement("canvas").getContext("2d");
  if (!paint) throw new Error("Could not test the oracle poster");
  const onActor = paint.isPointInPath(
    new Path2D(pose.outline),
    (point.x * width - left) / scale,
    ((1 - point.y) * height - top) / scale,
  );
  return { ...point, onActor };
}
