import { useCallback, useEffect, useRef, useState } from "react";
import { createTempleMixer, type ShelfCue } from "./mixer";

export type { ShelfCue } from "./mixer";
const preference = "caulk-shelf-sound";

export function useShelfSound(plain: boolean, reading: boolean) {
  const mixer = useRef<ReturnType<typeof createTempleMixer> | null>(null);
  const optedIn = useRef(false);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    optedIn.current = localStorage.getItem(preference) === "on";
    setEnabled(optedIn.current);
    if (plain) return;
    function unlock(event: Event) {
      if (!optedIn.current || document.hidden) return;
      if (event.target instanceof Element && event.target.closest("a, .skills-sound")) return;
      mixer.current ??= createTempleMixer();
      mixer.current.wake();
    }
    function visibility() {
      if (document.hidden) mixer.current?.sleep();
      else if (optedIn.current) mixer.current?.wake();
    }
    window.addEventListener("pointerdown", unlock, true);
    window.addEventListener("keydown", unlock, true);
    const hide = () => mixer.current?.sleep();
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", visibility);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("pointerdown", unlock, true);
      window.removeEventListener("keydown", unlock, true);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", visibility);
      mixer.current?.dispose();
      mixer.current = null;
    };
  }, [plain]);

  useEffect(() => mixer.current?.setReading(reading), [reading]);
  const play = useCallback(
    (cue: ShelfCue, pan = 0, rate = 1) => mixer.current?.play(cue, pan, rate),
    [],
  );

  const speechLevel = useCallback(() => mixer.current?.speechLevel() ?? 0, []);

  function toggle() {
    optedIn.current = !optedIn.current;
    setEnabled(optedIn.current);
    localStorage.setItem(preference, optedIn.current ? "on" : "off");
    if (!optedIn.current) {
      mixer.current?.sleep();
      return;
    }
    mixer.current ??= createTempleMixer();
    mixer.current.setReading(reading);
    mixer.current.wake();
    play("copy");
  }
  return { enabled, play, speechLevel, toggle };
}
