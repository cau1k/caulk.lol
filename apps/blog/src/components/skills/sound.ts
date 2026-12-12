import { useCallback, useEffect, useRef, useState } from "react";
import { createMixer, type Play, type Speak } from "./mixer";

export type { ShelfCue } from "./mixer";
const preference = "caulk-shelf-sound";

export function useShelfSound(plain: boolean, reading: boolean, inTemple: boolean) {
  const mixer = useRef<ReturnType<typeof createMixer> | null>(null);
  const optedIn = useRef(false);
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    optedIn.current = localStorage.getItem(preference) !== "off";
    setEnabled(optedIn.current);
    if (plain) return;
    function unlock(event: Event) {
      if (!optedIn.current || document.hidden) return;
      if (event instanceof KeyboardEvent && !/^(Enter| |Escape|s|\?)$/i.test(event.key)) return;
      if (event.target instanceof Element && event.target.closest("a, .skills-sound")) return;
      mixer.current ??= createMixer(inTemple);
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
  }, [plain, inTemple]);

  useEffect(() => mixer.current?.setReading(reading), [reading]);
  const play = useCallback<Play>((...args) => mixer.current?.play(...args), []);

  const speak = useCallback<Speak>((line, done) => mixer.current?.speak(line, done) ?? false, []);
  const speechLevel = useCallback(() => mixer.current?.speechLevel() ?? 0, []);

  function toggle() {
    if (plain) return;
    optedIn.current = !optedIn.current;
    setEnabled(optedIn.current);
    localStorage.setItem(preference, optedIn.current ? "on" : "off");
    if (!optedIn.current) {
      mixer.current?.sleep();
      return;
    }
    mixer.current ??= createMixer(inTemple);
    mixer.current.setReading(reading);
    mixer.current.wake();
    play("copy");
  }
  return { enabled, play, speak, speechLevel, toggle };
}
