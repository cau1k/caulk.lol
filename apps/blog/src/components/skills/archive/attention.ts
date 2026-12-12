import { performancePlate } from "./performance";
import type { projection } from "./screen";
import { respiration } from "./respiration";
import { weather } from "./weather";

type Glance = { turn: number; lift: number; until: number };

export function attention(
  canvas: HTMLCanvasElement,
  sky: HTMLCanvasElement,
  stage: HTMLElement,
  images: HTMLImageElement[],
  tall: boolean,
  screen: NonNullable<ReturnType<typeof projection>>,
  speechLevel: () => number,
) {
  const [atlas, clouds, stars] = images;
  const air = weather(sky, clouds, stars, tall);
  const body = respiration();
  const paint = performancePlate(canvas, atlas);
  let elapsed = 0;
  let flex = 0;
  let reach = 0;
  let settle = 0;
  let nod = 0;
  let idleUntil = 0;
  let aim: Glance = { turn: 0, lift: 0, until: 0 };
  let wandering = { turn: 0, lift: 0 };
  let heldUntil = 0;
  let last = 0;
  let frame = 0;
  let pose = 0;
  let speed = 0;
  let listening = true;

  function glance(target: EventTarget | null, x: number, y: number, deliberate: boolean) {
    const at = performance.now();
    if (!deliberate && at < heldUntil) return;
    const node = target instanceof Element ? target.closest("button") : null;
    const book = node?.matches(".archive-book");
    const moon = node?.matches(".archive-moon");
    const visitor = node?.matches(".archive-philosopher");
    if (node && ((!visitor && !node.matches(".archive-sky")) || node.matches(":focus-visible"))) {
      const box = node.getBoundingClientRect();
      x = box.left + box.width / 2;
      y = box.top + box.height / 2;
    }
    const rect = stage.getBoundingClientRect();
    const dx = (x - rect.left) / rect.width - 0.5;
    const dy = (y - rect.top) / rect.height;
    const sky = dy < 0.24 || (node?.matches(".archive-sky") && deliberate);
    let lift = 0;
    if (sky) lift = 29 + Math.min(1, Math.max(0, (0.24 - dy) * 5)) * 23;
    if (visitor) lift = 39 + Math.tanh((0.26 - dy) * 9) * 6;
    if (moon) lift = 56;
    const strength = deliberate ? 1 : book ? 0.9 : 0.8;
    aim = {
      turn: Math.tanh(dx * (book ? 11 : 5)) * 24 * strength,
      lift,
      until: at + (deliberate ? 2100 : book ? 3200 : 1550),
    };
    if (book || deliberate) {
      reach = deliberate ? 1 : 0.65;
      settle = elapsed + (deliberate ? 0.9 : 0.54);
    }
    if (deliberate) heldUntil = at + 710;
  }
  function point(event: PointerEvent) {
    air.follow(event.clientX, event.clientY);
    glance(event.target, event.clientX, event.clientY, event.type === "pointerdown");
  }
  function stir(event: MouseEvent) {
    const button = event.target instanceof Element ? event.target.closest("button") : null;
    if (!button) return;
    if (!event.detail) glance(button, 0, 0, true);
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

  function draw(now: number) {
    frame = requestAnimationFrame(draw);
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
    last = now;
    elapsed += dt;
    const { ribs, fold, wind } = body.advance(dt);
    const weatherChanged = air.paint(dt, wind);
    const speaking = stage.hasAttribute("data-speaking");
    const jaw = speechLevel();
    const idle = !speaking && now > aim.until;
    if (idle && elapsed >= idleUntil) {
      // Notice a new arrival, then alternate between a passing glance,
      // studying the desk and looking out into the sky.
      const up = elapsed < 0.1 || (!wandering.lift && Math.random() < 0.42);
      idleUntil = elapsed + 1.65 + Math.random() * 2.5;
      wandering = {
        turn: Math.random() * 28 - 15,
        lift: up ? (elapsed < 0.1 ? 27 : 14 + Math.random() * 32) : 0,
      };
      reach = 0.25 + Math.random() * 0.54;
      settle = elapsed + 0.5 + Math.random() * 0.8;
    }
    const { lift, turn } = idle ? wandering : aim;
    const raised = speaking || lift > 0;
    // Both strips meet at the seated rest. Brake before crossing the joint,
    // even when a pointer reverses in the middle of a deep turn.
    if (listening !== raised && Math.abs(pose) < 0.34) {
      listening = raised;
      speed = pose = 0;
    }
    const crossing = listening !== raised;
    nod += (jaw - nod) * (1 - Math.exp(-dt * 7));
    const drift = Math.sin(elapsed * 1.74) * 1.45 + ribs * 2.55;
    let goal = listening ? lift + drift : turn - drift * 0.74;
    let damping = now < heldUntil ? 11 : 8.6;
    if (idle) damping = 3.9;
    if (speaking) {
      goal = 38.5 + drift - 4 * nod;
      damping = 14;
    }
    if (crossing) {
      goal = 0;
      damping = idle ? 7 : 23;
    }
    // Closed-form critically damped motion keeps velocity continuous across
    // new targets, including high refresh rate screens and dropped frames.
    const delta = pose - goal;
    const momentum = speed + damping * delta;
    const decay = Math.exp(-damping * dt);
    pose = goal + (delta + momentum * dt) * decay;
    speed = (speed - damping * momentum * dt) * decay;
    if (elapsed > settle) reach = 0;
    flex +=
      ((speaking ? 0.45 + nod * 0.48 : reach) - flex) * (1 - Math.exp(-dt * (speaking ? 6 : 3.6)));
    paint(listening, pose, jaw, flex, ribs, fold);
    screen.paint(weatherChanged);
  }
  function start() {
    stage.addEventListener("pointermove", point);
    stage.addEventListener("click", stir);
    stage.addEventListener("pointerdown", point);
    stage.addEventListener("focusin", focus);
    stage.addEventListener("pointerleave", release);
    stage.addEventListener("focusout", release);
    last = 0;
    frame = requestAnimationFrame(draw);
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
  return { start, stop, dispose: screen.dispose };
}
