import { createContext, use } from "react";
import type { useSound } from "./sound";

type NightState = {
  sound: ReturnType<typeof useSound>;
  invoke: () => void;
  eclipse: boolean;
  darken: () => void;
  storm: number;
  strike: () => void;
  raiseRome: () => void;
};

export const NightContext = createContext<NightState | null>(null);

export function useNight() {
  const value = use(NightContext);
  if (!value) throw new Error("No night scene mounted");
  return value;
}
