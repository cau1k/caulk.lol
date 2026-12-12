import { useEffect, useRef } from "react";
import type { Skill } from "../catalog";

// tablets.py renders one turn into five columns by four rows. Stepping
// between exact cells keeps the engraving sharp, even when played in reverse.
const frames = Array.from({ length: 20 }, (_, i) => ({
  backgroundPosition: `${(i % 5) * 25}% ${(Math.floor(i / 5) * 100) / 3}%`,
  easing: "steps(1, end)",
}));

export function Tablet({
  skill,
  seen,
  selected,
  instant,
  index,
}: {
  skill: Skill;
  seen: boolean;
  selected: boolean;
  instant: boolean;
  index: number;
}) {
  const plate = useRef<HTMLSpanElement>(null);
  const inscription = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = plate.current;
    const text = inscription.current;
    if (!el || !text || instant) return;
    const timing: KeyframeAnimationOptions = {
      duration: selected ? 375 : 830,
      delay: selected ? 0 : index * 125,
      direction: selected ? "reverse" : "normal",
      fill: "both",
    };
    const spin = el.animate(frames, timing);
    const title = text.animate(
      [{ opacity: 0 }, { opacity: 0, offset: 0.72 }, { opacity: 1 }],
      timing,
    );
    return () => {
      spin.cancel();
      title.cancel();
    };
  }, [selected, instant, index]);

  return (
    <span
      className="archive-plate"
      ref={plate}
      style={{ backgroundImage: `url(/media/skills/${skill.id}.webp)` }}
    >
      <span ref={inscription}>
        <span>{index === 0 ? "I" : "II"}</span>
        <strong>{skill.title}</strong>
        <small>{skill.category}</small>
        <i aria-hidden="true">{seen ? "✓" : "✦"}</i>
      </span>
    </span>
  );
}
