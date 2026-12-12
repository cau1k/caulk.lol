import { performancePlate } from "./performance";
import { posture } from "./posture";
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
  const actor = posture();
  let elapsed = 0;
  let reach = 0;
  let settle = 0;
  let idleUntil = 0;
  let aim: Glance = { turn: 0, lift: 0, until: 0 };
  let wandering = { turn: 0, lift: 0 };
  let heldUntil = 0;
  let last = 0;
  let frame = 0;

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
    const strength = deliberate || book ? 1 : 0.91;
    aim = {
      turn: Math.tanh(dx * (book ? 14 : 5)) * 24 * strength,
      lift,
      until: at + (deliberate ? 3200 : book ? 4600 : 2350),
    };
    if (book || deliberate) {
      reach = deliberate ? 1 : 0.65;
      settle = elapsed + (deliberate ? 1.55 : 1.1);
    }
    if (deliberate) heldUntil = at + 920;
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
    // A press moves focus off the preceding target. That focusout (or
    // pointerleave on a touch screen) must not cancel the new gesture.
    const now = performance.now();
    if (now > heldUntil) aim.until = Math.min(aim.until, now + 200);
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
    // Finish the sentence facing the reader, then follow the latest cue.
    if (speaking && aim.until > now) aim.until = Math.max(aim.until, now + 1800);
    const idle = !speaking && now > aim.until;
    if (idle && elapsed >= idleUntil) {
      // Notice a new arrival, then alternate between a passing glance,
      // studying the desk and looking out into the sky.
      const up = elapsed < 0.1 || (!wandering.lift && Math.random() < 0.42);
      idleUntil = elapsed + 4.2 + Math.random() * 3.6;
      wandering = {
        turn: Math.random() * 36 - 18,
        lift: up ? (elapsed < 0.1 ? 35 : 22 + Math.random() * 29) : 0,
      };
      reach = 0.25 + Math.random() * 0.54;
      settle = elapsed + 0.95 + Math.random() * 1.2;
    }
    const { lift, turn } = idle ? wandering : aim;
    if (elapsed > settle) reach = 0;
    const drift = Math.sin(elapsed * 0.91) * 0.46 + ribs * 0.38;
    const { raised, pose, flex, arc } = actor.advance(dt, {
      lift: lift > 0 ? Math.min(56, lift + drift) : 0,
      turn: turn - drift,
      reach,
      idle,
      speaking,
      jaw,
    });
    paint(raised, pose, jaw, flex, ribs, fold, arc);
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
