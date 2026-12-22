import { createContext, use } from "react";
import type { useDecisions } from "./decision";
import type { useSound } from "./sound";

type JournalState = ReturnType<typeof useDecisions> & {
  sound: ReturnType<typeof useSound>;
  invoke: () => void;
  raiseRome: () => void;
};

export const JournalContext = createContext<JournalState | null>(null);

export function useJournal() {
  const value = use(JournalContext);
  if (!value) throw new Error("No journal mounted");
  return value;
}
