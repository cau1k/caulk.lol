import { type RefObject, useEffect, useRef, useState } from "react";
import type { FooterPlayback } from "./renderer";

/** The poster is already visible. Initialize WebGL only when the reader activates
 * the camera, then keep the same pose across pauses and route changes. */
export function useFooterScene(ref: RefObject<HTMLDivElement | null>, near: boolean) {
  const controlRef = useRef<HTMLButtonElement>(null);
  const [status, setStatus] = useState<"paused" | "playing" | "unavailable">("paused");
  useEffect(() => {
    const host = ref.current;
    const control = controlRef.current;
    if (import.meta.env.SSR || !near || !host || !control) return;
    const surface = host;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const controller = new AbortController();
    const { signal } = controller;
    let visible = false;
    let requested = false;
    // A deep link can place the artwork under a stationary mouse before hydration.
    let engaged = matchMedia("(hover: hover)").matches && control.matches(":hover");
    let pointerType = "";
    let playback: FooterPlayback | undefined;

    function sync() {
      const canRender = visible && !document.hidden && !motion.matches;
      if (playback) {
        const play = canRender && engaged;
        playback.setPlaying(play);
        setStatus(play ? "playing" : "paused");
        return;
      }
      if (!canRender || !engaged || requested) return;
      requested = true;
      void import("./renderer")
        .then(({ loadFooterScene }) => loadFooterScene(surface, controller.signal))
        .then((scene) => {
          if (controller.signal.aborted) return scene.dispose();
          playback = scene;
          sync();
        })
        .catch((error: unknown) => {
          if (signal.aborted) return;
          setStatus("unavailable");
          console.error("Loading the Blender footer failed", error);
        });
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(surface);
    function engage(value: boolean) {
      engaged = value;
      sync();
    }
    control.addEventListener(
      "pointerenter",
      (event) => {
        if (event.pointerType === "mouse") engage(true);
      },
      { signal },
    );
    control.addEventListener(
      "pointerleave",
      (event) => {
        if (event.pointerType === "mouse") engage(false);
      },
      { signal },
    );
    // Touch also dispatches a compatibility click. Toggle once, on click, so a
    // swipe can scroll the page without starting the camera. Keyboard clicks have detail 0.
    control.addEventListener(
      "pointerdown",
      (event) => {
        pointerType = event.pointerType;
      },
      { signal },
    );
    control.addEventListener(
      "click",
      (event) => {
        if (event.detail === 0 || pointerType !== "mouse") engage(!engaged);
      },
      { signal },
    );
    control.addEventListener("blur", () => engage(false), { signal });
    document.addEventListener("visibilitychange", sync, { signal });
    motion.addEventListener("change", sync, { signal });
    return () => {
      controller.abort();
      playback?.dispose();
      observer.disconnect();
    };
  }, [near, ref]);
  return { controlRef, status };
}
