import { type RefObject, useEffect, useEffectEvent, useRef, useState } from "react";
import { useJournal } from "./context";
import { type Chapter, type Moment, prologue } from "./library";

export type Scene = "bay" | Moment["id"] | "ending";

const arrivals = {
  bay: ["close", 0],
  reply: ["turn", 0],
  byline: ["horn", -0.69],
  cache: ["sail", -0.18],
  review: ["temple", 0.77],
  ending: ["eclipse", 0.16],
} as const;

export function useTravel(chapters: readonly Chapter[]) {
  const route: Scene[] = ["bay", "reply", ...chapters.map((c) => c.id), "ending"];
  const [scene, setScene] = useState<Scene>("bay");
  const [preview, setPreview] = useState<Moment["id"]>();
  const world = useRef<HTMLElement>(null);
  const { sound } = useJournal();
  const moment = scene === "reply" ? prologue : chapters.find(({ id }) => id === scene);

  function go(target: Scene) {
    setPreview(undefined);
    if (target === scene) return;
    setScene(target);
    const [cue, pan] = arrivals[target];
    sound.play(cue, pan);
    requestAnimationFrame(() => {
      const destination = world.current?.querySelector<HTMLElement>("[data-arrival]");
      destination?.focus({ preventScroll: true });
    });
  }

  function step(direction: number) {
    const index = route.indexOf(scene);
    const next =
      scene === "bay" && direction < 0
        ? route.length - 2
        : (index + direction + route.length) % route.length;
    go(route[next]);
  }

  const move = useEffectEvent(step);
  const exit = useEffectEvent(() => go("bay"));

  useEffect(() => {
    const host = world.current;
    if (!host) return;
    const controller = new AbortController();
    const { signal } = controller;
    let lastWheel = -Infinity;
    let distance = 0;
    // A trackpad gesture includes a long inertial tail. Only advance once,
    // even if the user has already begun reading the next passage.
    host.addEventListener(
      "wheel",
      (event) => {
        if (
          event.ctrlKey ||
          event.metaKey ||
          scrollable(event.target) ||
          document.querySelector("dialog[open], [data-rome=true]")
        )
          return;
        event.preventDefault();
        const gap = event.timeStamp - lastWheel;
        lastWheel = event.timeStamp;
        if (gap > 180) distance = 0;
        if (Number.isNaN(distance)) return;
        const axis = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
        distance += axis * (event.deltaMode === 0 ? 1 : 32);
        if (Math.abs(distance) < 48) return;
        move(Math.sign(distance));
        distance = Number.NaN;
      },
      { passive: false, signal },
    );
    window.addEventListener(
      "keydown",
      (event) => {
        if (
          event.altKey ||
          event.ctrlKey ||
          event.metaKey ||
          event.defaultPrevented ||
          event.repeat ||
          document.querySelector("dialog[open], [data-rome=true]") ||
          (event.target instanceof HTMLElement &&
            event.target.closest("input, textarea, select, [contenteditable]"))
        )
          return;
        if (event.key === "Escape") return exit();
        if (["j", "ArrowDown", "ArrowRight"].includes(event.key)) {
          event.preventDefault();
          move(1);
        }
        if (["k", "ArrowUp", "ArrowLeft"].includes(event.key)) {
          event.preventDefault();
          move(-1);
        }
      },
      { signal },
    );
    return () => controller.abort();
  }, []);

  useDrag(world, step);
  return { world, scene, go, step, moment, preview, setPreview };
}

function scrollable(target: EventTarget | null) {
  const panel = target instanceof Element && target.closest(".passage");
  return panel && panel.scrollHeight > panel.clientHeight;
}

function useDrag(world: RefObject<HTMLElement | null>, step: (direction: number) => void) {
  const move = useEffectEvent(step);
  useEffect(() => {
    const host = world.current;
    if (!host) return;
    const controller = new AbortController();
    const { signal } = controller;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let start: { x: number; y: number; id: number } | undefined;
    host.addEventListener(
      "pointerdown",
      (e) => {
        if (
          !e.isPrimary ||
          e.button ||
          scrollable(e.target) ||
          (e.target instanceof Element && e.target.closest("button, a, dialog"))
        )
          return;
        start = { x: e.clientX, y: e.clientY, id: e.pointerId };
        host.setPointerCapture(e.pointerId);
      },
      { signal },
    );
    // Chromium can consume the first tap after a fast fling to stop
    // inertial scrolling. Only suppress that fling on a map drag. Keep
    // native pinch zoom and scrolling inside long passages and dialogs.
    host.addEventListener(
      "touchmove",
      (event) => {
        if (start && event.cancelable && event.touches.length === 1) event.preventDefault();
      },
      { passive: false, signal },
    );
    host.addEventListener(
      "pointermove",
      (e) => {
        if (!start || start.id !== e.pointerId || reduced.matches) return;
        const dx = e.clientX - start.x;
        const dy = e.clientY - start.y;
        host.style.setProperty(
          "--drag",
          `${Math.tanh((Math.abs(dx) > Math.abs(dy) ? dx : dy) / 260) * 4}vw`,
        );
      },
      { signal },
    );
    const end = (e: PointerEvent) => {
      if (!start || start.id !== e.pointerId) return;
      const dx = start.x - e.clientX;
      const dy = start.y - e.clientY;
      start = undefined;
      host.style.removeProperty("--drag");
      if (e.type === "pointerup" && Math.max(Math.abs(dx), Math.abs(dy)) > 44) {
        move(Math.sign(Math.abs(dx) > Math.abs(dy) ? dx : dy));
      }
    };
    host.addEventListener("pointerup", end, { signal });
    host.addEventListener("pointercancel", end, { signal });
    return () => controller.abort();
  }, [world]);
}
