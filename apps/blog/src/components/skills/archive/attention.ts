import { respiration } from "./respiration";
import { weather } from "./weather";

// The scan's wrist and chin meet. The Blender actions rotate about that contact.
// Frames 0–40 turn west to east through rest. Frames 41–59 lift from rest.
const rest = 20;

// Keep the cropped camera gates aligned with plates.py. The border weights
// are already in the alpha channel, including the seam behind the ear.
const head = { cols: 15, offset: 0, x: 320, y: 20, w: 256, h: 272 };
const torso = { cols: 7, offset: 1088, x: 50, y: 20, w: 544, h: 336 };
const cape = { cols: 7, offset: 2096, x: 20, y: 300, w: 544, h: 320 };

type Glance = { turn: number; lift: number; until: number };

export function attention(
  canvas: HTMLCanvasElement,
  sky: HTMLCanvasElement,
  stage: HTMLElement,
  images: HTMLImageElement[],
  tall: boolean,
) {
  const [atlas, clouds, stars] = images;
  const air = weather(sky, clouds, stars, tall);
  const body = respiration();
  const ctx = canvas.getContext("2d")!;
  canvas.width = 660;
  canvas.height = 620;
  let aim: Glance = { turn: 0, lift: 0, until: 0 };
  let wandering: Glance = { turn: 0, lift: 0, until: 0 };
  let heldUntil = 0;
  let last = 0;
  let frame = 0;
  let pose = 0;
  let speed = 0;
  let listening = false;

  function glance(target: EventTarget | null, x: number, y: number, deliberate: boolean) {
    const at = performance.now();
    if (!deliberate && at < heldUntil) return;
    const node = target instanceof Element ? target.closest("button") : null;
    const book = node?.matches(".archive-book");
    const upward = node?.matches(".archive-moon,.archive-philosopher");
    if (node && (!node.matches(".archive-sky") || node.matches(":focus-visible"))) {
      const box = node.getBoundingClientRect();
      x = box.left + box.width / 2;
      y = box.top + box.height / 2;
    }
    const rect = stage.getBoundingClientRect();
    const dx = (x - rect.left) / rect.width - 0.5;
    const dy = (y - rect.top) / rect.height;
    const lift = upward || (dy < 0.22 && Math.abs(dx) < 0.27);
    const strength = deliberate ? 1 : book ? 0.76 : 0.45;
    aim = {
      turn: lift ? 0 : Math.tanh(dx * (book ? 10 : 4)) * 20 * strength,
      lift: lift ? 19 * strength : 0,
      until: at + (deliberate ? 1650 : book ? 3000 : 1150),
    };
    if (deliberate) heldUntil = at + 710;
  }
  function point(event: PointerEvent) {
    air.follow(event.clientX, event.clientY);
    glance(event.target, event.clientX, event.clientY, event.type === "pointerdown");
  }
  function stir(event: MouseEvent) {
    const button = event.target instanceof Element ? event.target.closest("button") : null;
    if (!button) return;
    if (button.matches(".archive-brazier")) body.stir(1.65);
    if (!button.matches(".archive-moon,.archive-sky")) return;
    const rect = button.getBoundingClientRect();
    air.part(
      event.detail ? event.clientX : rect.left + rect.width / 2,
      event.detail ? event.clientY : rect.top + rect.height / 2,
    );
    body.stir(2.7);
  }
  function focus(event: FocusEvent) {
    if (event.target instanceof Element && event.target.matches(":focus-visible"))
      glance(event.target, 0, 0, false);
  }
  function release() {
    air.release();
    aim.until = Math.min(aim.until, Math.max(performance.now() + 200, heldUntil));
  }

  function blend(
    { cols, offset, x, y, w, h }: typeof head,
    index: number,
    next: number,
    fraction: number,
  ) {
    ctx.globalAlpha = 1 - fraction;
    ctx.drawImage(
      atlas,
      (index % cols) * w,
      offset + Math.floor(index / cols) * h,
      w,
      h,
      x,
      y,
      w,
      h,
    );
    if (!fraction) return;
    ctx.globalAlpha = fraction;
    ctx.drawImage(atlas, (next % cols) * w, offset + Math.floor(next / cols) * h, w, h, x, y, w, h);
  }
  function draw(now: number) {
    frame = requestAnimationFrame(draw);
    if (last && now - last < 1000 / 45) return;
    const dt = last ? Math.min((now - last) / 1000, 0.12) : 0;
    last = now;
    const { ribs, fold, wind } = body.advance(dt);
    air.paint(dt, wind);
    const idle = now > aim.until;
    if (idle && now > wandering.until) {
      const lookUp = !wandering.lift && Math.random() < 0.21;
      wandering = {
        turn: Math.random() * 10 - 5,
        lift: lookUp ? 5 + Math.random() * 5 : 0,
        until: now + 1450 + Math.random() * 3100,
      };
    }
    const { lift, turn } = idle ? wandering : aim;
    // Enter a new action through the common rest pose; never skip between two
    // unrelated frames if a visitor changes direction in the middle of a turn.
    const switching = listening !== lift > 0.2;
    if (switching && Math.abs(pose) < 0.28) {
      listening = !listening;
      speed = pose = 0;
    }
    const goal = switching ? 0 : listening ? lift : turn - (idle ? ribs * 1.8 : 0);
    const damping = idle ? 4.3 : switching ? 16 : now < heldUntil ? 13 : 8;
    const delta = pose - goal;
    const momentum = speed + damping * delta;
    const decay = Math.exp(-damping * dt);
    pose = goal + (delta + momentum * dt) * decay;
    speed = (speed - damping * momentum * dt) * decay;
    const position = Math.round(pose * 16) / 16;
    const index = listening
      ? Math.min(19, Math.max(0, position))
      : rest + Math.min(20, Math.max(-20, position));
    const lower = Math.floor(index);
    const fraction = index - lower;
    const cell = (i: number) => (listening ? (i === 0 ? rest : i + 40) : i);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = "lighter";
    blend(head, cell(lower), cell(lower + 1), fraction);
    const chest = ribs * 17;
    blend(torso, Math.floor(chest), Math.ceil(chest), chest % 1);
    const hem = fold * 42;
    blend(cape, Math.floor(hem), (Math.floor(hem) + 1) % 42, hem % 1);
    canvas.dataset.pose = String(listening ? 40 + position : position);
  }
  function start() {
    stage.addEventListener("pointermove", point);
    stage.addEventListener("click", stir);
    stage.addEventListener("pointerdown", point);
    stage.addEventListener("focusin", focus);
    stage.addEventListener("pointerleave", release);
    stage.addEventListener("focusout", release);
    last = 0;
    draw(performance.now());
  }
  function stop() {
    cancelAnimationFrame(frame);
    stage.removeEventListener("click", stir);
    stage.removeEventListener("pointermove", point);
    stage.removeEventListener("pointerdown", point);
    stage.removeEventListener("focusin", focus);
    stage.removeEventListener("pointerleave", release);
    stage.removeEventListener("focusout", release);
  }
  return { start, stop };
}
