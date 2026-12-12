import { useEffect, useRef, useState } from "react";
import type { Skill } from "../catalog";
import type { Play } from "../mixer";

// books.py renders the whole binding, including the curl of each sheet. Only
// the image changes pose. The button stays put when the cover swings out.
const frames = Array.from({ length: 36 }, (_, i) => ({
  backgroundPosition: `${(i % 6) * 20}% ${Math.floor(i / 6) * 20}%`,
  easing: "steps(1, end)",
}));
const duration = 1100;

export function Book({
  skill,
  still,
  active,
  chosen,
  disabled,
  play,
  choose,
  arrive,
}: {
  skill: Skill;
  still: boolean;
  active: boolean;
  chosen: boolean;
  disabled: boolean;
  play: Play;
  choose: (button: HTMLButtonElement) => void;
  arrive: () => void;
}) {
  const cover = useRef<HTMLSpanElement>(null);
  const motion = useRef<Animation | null>(null);
  const [near, setNear] = useState(false);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const preview = (hover || focus) && !disabled;
  const open = chosen || preview;
  const [binding, setBinding] = useState("closed");
  const onArrival = useRef(arrive);

  // Only nearby bindings need the full 36-frame texture. The first pose
  // is also the complete cover for visitors who prefer reduced motion.
  useEffect(() => {
    const node = cover.current;
    if (!node || still) return;
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), {
      root: node.closest(".archive-books"),
      rootMargin: "0px 25%",
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [still]);
  useEffect(() => {
    onArrival.current = arrive;
  }, [arrive]);
  useEffect(() => {
    const el = cover.current;
    if (!el || still) return;
    const action = el.animate(frames, { duration, fill: "both" });
    action.pause();
    motion.current = action;
    return () => {
      action.cancel();
      motion.current = null;
    };
  }, [still]);
  useEffect(() => {
    const action = motion.current;
    if (!action) {
      if (chosen) onArrival.current();
      return;
    }
    const elapsed = Number(action.currentTime);
    const end = () => {
      setBinding(open ? "open" : "closed");
      if (chosen) onArrival.current();
    };
    if (open ? elapsed >= duration : elapsed <= 0) {
      // A second focus or pointer event can reverse play() before its first
      // frame. Cancel that pending playback even if the cover is already here.
      action.pause();
      action.currentTime = open ? duration : 0;
      end();
      return;
    }
    setBinding(open ? "opening" : "closing");
    action.onfinish = end;
    action.playbackRate = chosen ? 2.2 : open ? 1 : -1.55;
    action.play();
    return () => {
      action.onfinish = null;
    };
  }, [chosen, open, still]);

  // A crossing pointer often passes several volumes. Sound only the one it
  // lingers on, and leave the first visit silent until a user gesture.
  useEffect(() => {
    if (!preview) return;
    const timer = setTimeout(() => {
      const box = cover.current?.getBoundingClientRect();
      if (!box) return;
      const pan = ((box.left + box.width / 2) / window.innerWidth) * 2 - 1;
      play("open", pan, 0.85, 0.23);
      play(
        skill.binding === "lyre" ? "harp" : "glass",
        pan,
        skill.binding === "lyre" ? 1.5 : 0.75,
        0.18,
      );
    }, 185);
    return () => clearTimeout(timer);
  }, [preview, play, skill]);

  return (
    <button
      type="button"
      className="archive-book"
      aria-label={`Open ${skill.title}`}
      data-current={active || undefined}
      data-binding={binding}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setHover(true);
      }}
      onPointerLeave={() => setHover(false)}
      onFocus={(event) => setFocus(event.currentTarget.matches(":focus-visible"))}
      onBlur={() => setFocus(false)}
      onClick={(event) => {
        if (!disabled) choose(event.currentTarget);
      }}
    >
      <span
        className="archive-binding"
        ref={cover}
        style={
          near && !still
            ? { backgroundImage: `url(/media/skills/${skill.binding}-book.webp)` }
            : {
                backgroundImage: `url(/media/skills/${skill.binding}-cover.webp)`,
                backgroundSize: "100% 100%",
              }
        }
      />
      <span className="archive-title">{skill.title}</span>
    </button>
  );
}
