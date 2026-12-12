// Gates match plates.py. The texture stores two samples per three pixels of
// the actor camera. All indices here are zero based.
const head = { cols: 18, offset: 0, x: 246, y: 0, w: 330, h: 414 };
const hand = { cols: 12, offset: 3312, x: 375, y: 384, w: 180, h: 180 };
const chest = { cols: 19, offset: 3492, x: 36, y: 54, w: 312, h: 312 };
const hem = { cols: 9, offset: 4428, x: 18, y: 300, w: 540, h: 324 };
const scale = 2 / 3;

export function performancePlate(canvas: HTMLCanvasElement, atlas: HTMLImageElement) {
  canvas.width = 660;
  canvas.height = 620;
  const ctx = canvas.getContext("2d")!;
  ctx.globalCompositeOperation = "lighter";
  function paint(gate: typeof head, index: number, gain: number) {
    if (gain <= 0) return;
    const { cols, offset, x, y, w, h } = gate;
    ctx.globalAlpha = gain;
    ctx.drawImage(
      atlas,
      (index % cols) * w * scale,
      (offset + Math.floor(index / cols) * h) * scale,
      w * scale,
      h * scale,
      x,
      y,
      w,
      h,
    );
  }
  function sample(gate: typeof head, position: number) {
    const first = Math.floor(position);
    const weight = position - first;
    paint(gate, first, 1 - weight);
    paint(gate, gate === hem ? (first + 1) % 42 : first + 1, weight);
  }
  // Interpolate along both axes of the Cycles performance. Each jaw depth
  // was lit and rendered at the same thirteen inclinations of the head.
  function portrait(index: number, jaw: number, weight: number) {
    if (index < 81 || index > 93 || jaw === 0) return paint(head, index, weight);
    const depth = jaw * 3;
    const level = Math.floor(depth);
    const cell = (i: number) => (i === 0 ? index : 105 + 13 * (i - 1) + index - 81);
    paint(head, cell(level), weight * (1 - depth + level));
    paint(head, cell(level + 1), weight * (depth - level));
  }
  // Five turns share their centre pose with the start of the lift.
  // Only the neck continues past eye contact (position 40) to the moon.
  // Each row repeats these poses at a different depth of inhalation.
  function torso(raised: boolean, position: number, ribs: number) {
    const column = raised ? Math.min(1, position / 40) * 14 : position / 12;
    const first = Math.floor(column);
    const depth = ribs * 2;
    const row = Math.floor(depth);
    function breathe(i: number, weight: number) {
      const cell = !raised ? i : i === 0 ? 2 : i + 4;
      paint(chest, row * chest.cols + cell, weight * (1 - depth + row));
      paint(chest, (row + 1) * chest.cols + cell, weight * (depth - row));
    }
    breathe(first, 1 - column + first);
    breathe(first + 1, column - first);
  }
  return (raised: boolean, pose: number, jaw: number, flex: number, ribs: number, fold: number) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const position = raised
      ? Math.min(56, Math.max(0, pose))
      : Math.min(48, Math.max(0, 24 + pose));
    const index = Math.floor(position);
    const cell = (i: number) => (!raised ? i : i === 0 ? 24 : 48 + i);
    portrait(cell(index), jaw, 1 - position + index);
    portrait(cell(index + 1), jaw, position - index);
    sample(hand, flex * 11);
    torso(raised, position, ribs);
    sample(hem, fold * 42);
    canvas.dataset.pose = String(raised ? 48 + position : pose);
    canvas.dataset.jaw = String(jaw);
  };
}
