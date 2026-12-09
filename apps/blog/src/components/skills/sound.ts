import { useEffect, useRef, useState } from "react";

export type ShelfCue = "open" | "close" | "copy" | "summon" | "thunder" | "invoke";
const preference = "caulk-shelf-sound";

/** The first gesture loads one small render. Reusing the element also lets a
 * new cue interrupt the previous one when a reader moves quickly. */
export function useShelfSound(plain: boolean) {
  const player = useRef<HTMLAudioElement>(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    setEnabled(localStorage.getItem(preference) === "on");
  }, []);

  useEffect(() => {
    const audio = player.current;
    return () => audio?.pause();
  }, [plain]);

  function play(cue: ShelfCue) {
    if (enabled && player.current) playCue(player.current, cue);
  }

  function toggle() {
    setEnabled(!enabled);
    localStorage.setItem(preference, enabled ? "off" : "on");
    if (enabled) {
      player.current?.pause();
      return;
    }
    if (player.current) playCue(player.current, "copy");
  }

  return { player, enabled, play, toggle };
}

function playCue(audio: HTMLAudioElement, cue: ShelfCue) {
  audio.src = `/media/skills/${cue}.wav`;
  void audio.play().catch((error: unknown) => {
    // Replacing a cue or leaving the scene can interrupt a pending play().
    if (error instanceof DOMException && error.name === "AbortError") return;
    console.warn("Shelf audio could not play", error);
  });
}
