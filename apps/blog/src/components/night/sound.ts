import { useEffect, useEffectEvent, useRef, useState } from "react";
import { createSound, type Cue } from "./audio";

const key = "caulk:night:sound";

export function useSound(reading: boolean) {
  const mixer = useRef<ReturnType<typeof createSound> | null>(null);
  const selected = useRef(false);
  const [enabled, setEnabled] = useState(false);
  const [error, setError] = useState(false);

  function wake() {
    mixer.current ??= createSound();
    mixer.current.reading(reading);
    void mixer.current.wake().catch((reason) => {
      console.error("Could not play the night mix", reason);
      mixer.current?.sleep();
      selected.current = false;
      setEnabled(false);
      setError(true);
    });
  }

  function toggle() {
    selected.current = !selected.current;
    setEnabled(selected.current);
    setError(false);
    localStorage.setItem(key, selected.current ? "on" : "off");
    if (!selected.current) return mixer.current?.sleep();
    wake();
    play("turn");
  }

  function play(sound: Cue, pan = 0, index = 0) {
    if (selected.current) mixer.current?.play(sound, pan, index);
  }

  function speak(id: string) {
    if (selected.current) mixer.current?.speak(id);
  }

  const resume = useEffectEvent(wake);

  useEffect(() => {
    mixer.current?.reading(reading);
  }, [reading]);

  useEffect(() => {
    selected.current = localStorage.getItem(key) === "on";
    setEnabled(selected.current);
    // Returning visitors still need a trusted gesture to unlock audio in Safari.
    function unlock() {
      if (selected.current && !mixer.current) resume();
    }
    function suspend() {
      mixer.current?.sleep();
    }
    function visibility() {
      if (document.hidden) return suspend();
      if (selected.current && mixer.current) resume();
    }
    window.addEventListener("pointerdown", unlock, true);
    window.addEventListener("keydown", unlock, true);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pageshow", visibility);
    window.addEventListener("pagehide", suspend);
    return () => {
      window.removeEventListener("pointerdown", unlock, true);
      window.removeEventListener("keydown", unlock, true);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pageshow", visibility);
      window.removeEventListener("pagehide", suspend);
      mixer.current?.dispose();
      mixer.current = null;
    };
  }, []);

  return { enabled, error, toggle, play, speak };
}
