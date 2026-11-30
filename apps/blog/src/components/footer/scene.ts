import { type RefObject, useEffect } from "react";
import type { FooterPlayback } from "./renderer";

/** The root footer stays mounted as routes change. Keep its camera alive and
 * stop its clock whenever the artwork is offscreen or the tab is hidden. */
export function useFooterScene(ref: RefObject<HTMLDivElement | null>, near: boolean) {
  useEffect(() => {
    const host = ref.current;
    if (import.meta.env.SSR || !near || !host) return;
    const surface = host;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const controller = new AbortController();
    let visible = false;
    let requested = false;
    let playback: FooterPlayback | undefined;

    function sync() {
      const play = visible && !document.hidden && !motion.matches;
      if (playback) return playback.setPlaying(play);
      if (!play || requested) return;
      requested = true;
      void import("./renderer")
        .then(({ loadFooterScene }) => loadFooterScene(surface, controller.signal))
        .then((scene) => {
          if (controller.signal.aborted) return scene.dispose();
          playback = scene;
          sync();
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted) console.error("Loading the Blender footer failed", error);
        });
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(surface);
    document.addEventListener("visibilitychange", sync);
    motion.addEventListener("change", sync);
    return () => {
      controller.abort();
      playback?.dispose();
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      motion.removeEventListener("change", sync);
    };
  }, [near, ref]);
}
