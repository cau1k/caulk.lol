import { useEffect, useRef, useState } from "react";
import "./emblem.css";

const atlas = "/media/aristotle-turn.webp";

/** Keep the full silver portrait until both its turntable and its viewer are ready. */
export function FooterEmblem({ near }: { near: boolean }) {
  const host = useRef<HTMLSpanElement>(null);
  const [turning, setTurning] = useState(false);
  useEffect(() => {
    if (!near || !host.current) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) return;
    let active = true;
    let decoded = false;
    let visible = false;
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      start();
    });
    function start() {
      if (!active || !visible || !decoded) return;
      observer.disconnect();
      setTurning(true);
    }
    function settle() {
      if (!motion.matches) return;
      active = false;
      observer.disconnect();
      setTurning(false);
    }
    observer.observe(host.current);
    motion.addEventListener("change", settle);
    const sprite = new Image();
    sprite.src = atlas;
    void sprite
      .decode()
      .then(() => {
        decoded = true;
        start();
      })
      .catch((error: unknown) => {
        if (active) console.error("Loading the footer logo turntable failed", error);
      });
    return () => {
      active = false;
      observer.disconnect();
      motion.removeEventListener("change", settle);
    };
  }, [near]);

  return (
    <span
      ref={host}
      aria-hidden="true"
      className="footer-emblem"
      data-turning={turning || undefined}
    >
      <img src="/media/aristotle-front.webp" alt="" width={128} height={128} loading="lazy" />
      {turning && <span onAnimationEnd={() => setTurning(false)} />}
    </span>
  );
}
