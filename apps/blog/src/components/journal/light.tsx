import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useJournal } from "./context";

export function useLight() {
  const { resolvedTheme, setTheme } = useTheme();
  const { sound } = useJournal();

  return (theme = resolvedTheme === "dark" ? "light" : "dark") => {
    if (theme === resolvedTheme) return;
    sound.play("eclipse", 0.3);
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || !document.startViewTransition) return setTheme(theme);
    document.startViewTransition(() => setTheme(theme));
  };
}

export function Light() {
  const change = useLight();
  return (
    <button
      type="button"
      className="light-switch"
      aria-label="Toggle reading light"
      title="Toggle reading light"
      onClick={() => change()}
    >
      <Moon size={20} strokeWidth={1.5} aria-hidden />
      <Sun size={21} strokeWidth={1.5} aria-hidden />
    </button>
  );
}
