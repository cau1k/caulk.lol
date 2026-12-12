// The scan's wrist and chin meet. The Blender actions rotate about that contact.
// Frames 0–40 turn west to east through rest. Frames 41–59 lift from rest.
const rest = 20;
const columns = 6;
const rows = 10;

type Glance = { turn: number; lift: number; until: number };

export function attention(canvas: HTMLCanvasElement, stage: HTMLElement, atlas: HTMLImageElement) {
  const ctx = canvas.getContext("2d")!;
  const w = (canvas.width = atlas.naturalWidth / columns);
  const h = (canvas.height = atlas.naturalHeight / rows);
  let aim: Glance = { turn: 0, lift: 0, until: 0 };
  let heldUntil = 0;
  let last = 0;
  let frame = 0;
  let pose = 0;
  let speed = 0;
  let listening = false;
  let painted = NaN;

  function glance(target: EventTarget | null, x: number, y: number, deliberate: boolean) {
    const at = performance.now();
    if (!deliberate && at < heldUntil) return;
    const node = target instanceof Element ? target.closest("button") : null;
    const book = node?.matches(".archive-book");
    const sky = node?.matches(".archive-moon,.archive-philosopher");
    if (node) {
      const box = node.getBoundingClientRect();
      x = box.left + box.width / 2;
      y = box.top + box.height / 2;
    }
    const rect = stage.getBoundingClientRect();
    const dx = (x - rect.left) / rect.width - 0.5;
    const dy = (y - rect.top) / rect.height;
    const lift = sky || (dy < 0.22 && Math.abs(dx) < 0.27);
    const strength = deliberate ? 1 : book ? 0.76 : 0.45;
    aim = {
      turn: lift ? 0 : Math.tanh(dx * (book ? 10 : 4)) * 20 * strength,
      lift: lift ? 19 * strength : 0,
      until: at + (deliberate ? 1650 : book ? 3000 : 1150),
    };
    if (deliberate) heldUntil = at + 710;
  }
  function point(event: PointerEvent) {
    glance(event.target, event.clientX, event.clientY, event.type === "pointerdown");
  }
  function focus(event: FocusEvent) {
    if (event.target instanceof Element && event.target.matches(":focus-visible"))
      glance(event.target, 0, 0, false);
  }
  function release() {
    aim.until = Math.min(aim.until, Math.max(performance.now() + 200, heldUntil));
  }

  function tile(index: number, alpha: number) {
    ctx.globalAlpha = alpha;
    ctx.drawImage(atlas, (index % columns) * w, Math.floor(index / columns) * h, w, h, 0, 0, w, h);
  }
  function draw(now: number) {
    frame = requestAnimationFrame(draw);
    if (now - last < 1000 / 45) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const idle = now > aim.until;
    // A quiet upward glance every so often, even on a stationary touch screen.
    const t = now / 1000;
    const lift = idle ? Math.max(0, Math.sin(t * 0.44 - 1)) ** 8 * 7 : aim.lift;
    const turn = idle ? Math.sin(t * 0.93) * 1.8 + Math.sin(t * 0.41) * 2.1 : aim.turn;
    // Enter a new action through the common rest pose; never skip between two
    // unrelated frames if a visitor changes direction in the middle of a turn.
    const switching = listening !== lift > 0.2;
    if (switching && Math.abs(pose) < 0.28) {
      listening = !listening;
      speed = pose = 0;
    }
    const goal = switching ? 0 : listening ? lift : turn;
    const damping = idle ? 4.3 : switching ? 16 : now < heldUntil ? 13 : 8;
    const delta = pose - goal;
    const momentum = speed + damping * delta;
    const decay = Math.exp(-damping * dt);
    pose = goal + (delta + momentum * dt) * decay;
    speed = (speed - damping * momentum * dt) * decay;
    const position = Math.round(pose * 16) / 16;
    if (position === painted && !switching) return;
    painted = position;
    const index = listening
      ? Math.min(19, Math.max(0, position))
      : rest + Math.min(20, Math.max(-20, position));
    const lower = Math.floor(index);
    const fraction = index - lower;
    const cell = (i: number) => (listening ? (i === 0 ? rest : i + 40) : i);
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";
    tile(cell(lower), 1 - fraction);
    if (fraction) tile(cell(lower + 1), fraction);
    canvas.dataset.pose = String(listening ? 40 + position : position);
  }
  stage.addEventListener("pointermove", point);
  stage.addEventListener("pointerdown", point);
  stage.addEventListener("focusin", focus);
  stage.addEventListener("pointerleave", release);
  stage.addEventListener("focusout", release);
  draw(performance.now());
  return () => {
    cancelAnimationFrame(frame);
    stage.removeEventListener("pointermove", point);
    stage.removeEventListener("pointerdown", point);
    stage.removeEventListener("focusin", focus);
    stage.removeEventListener("pointerleave", release);
    stage.removeEventListener("focusout", release);
  };
}
