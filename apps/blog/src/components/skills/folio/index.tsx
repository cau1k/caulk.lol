import { ArrowLeft, ArrowRight, Feather, Play as PlayIcon } from "lucide-react";
import {
  type Ref,
  type RefObject,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { Skill } from "../catalog";
import type { Play } from "../mixer";
import { Manuscript } from "./manuscript";
import { lift, turnLeaf, illuminate } from "./motion";
import "./folio.css";

export type Pages = { move: (direction: number) => boolean };

type VolumeProps = {
  skill: Skill;
  play: Play;
  origin: RefObject<DOMRect | null>;
  ref: Ref<Pages>;
};

export function Folio({ skill, play, origin, ref }: VolumeProps) {
  const spread = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLImageElement>(null);
  const type = useRef<HTMLElement>(null);
  const leaf = useRef<HTMLCanvasElement>(null);
  const [index, setIndex] = useState(0);
  const [end, setEnd] = useState(0);
  const [endpaper, setEndpaper] = useState(false);
  const wheel = useRef({ distance: 0, last: 0, until: 0 });
  const stop = useRef<(() => void) | undefined>(undefined);

  useLayoutEffect(() => {
    const book = spread.current!;
    const manuscript = type.current!;
    const from = origin.current;
    origin.current = null;
    const image = paper.current!;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    let alive = true;
    function arrive() {
      if (!alive) return;
      book.dataset.ready = "true";
      if (media.matches) return;
      if (from) lift(book, from);
      illuminate(book, from ? 380 : 0);
    }
    if (image.complete && image.naturalWidth) arrive();
    else image.addEventListener("load", arrive, { once: true });
    // CSS columns preserve the selected text across pages. The distance to
    // the next spread includes the gap across the centre seam.
    function paginate() {
      const style = getComputedStyle(manuscript);
      const gap = parseFloat(style.columnGap);
      const stride = parseFloat(style.width) + gap;
      const columns = Number(style.columnCount);
      // scrollWidth is rounded to whole pixels. Count complete leaves first
      // so accumulated rounding never adds a blank final spread.
      const leaves = Math.round(((manuscript.scrollWidth + gap) * columns) / stride);
      const last = Math.max(0, Math.ceil(leaves / columns) - 1);
      setEndpaper(columns === 2 && leaves % 2 === 1);
      setEnd(last);
      setIndex((old) => Math.min(old, last));
      manuscript.style.setProperty("--stride", `${stride}px`);
      updateLinks(manuscript);
    }
    const size = new ResizeObserver(paginate);
    const content = new MutationObserver(paginate);
    size.observe(manuscript);
    content.observe(manuscript, { subtree: true, childList: true, characterData: true });
    document.fonts.addEventListener("loadingdone", paginate);
    paginate();
    return () => {
      alive = false;
      image.removeEventListener("load", arrive);
      size.disconnect();
      content.disconnect();
      document.fonts.removeEventListener("loadingdone", paginate);
      stop.current?.();
    };
  }, [origin]);

  useLayoutEffect(() => {
    type.current!.style.setProperty("--index", String(index));
    updateLinks(type.current!);
  }, [index]);

  function move(direction: number) {
    const target = index + direction;
    if (target < 0 || target > end) return false;
    const doc = type.current!;
    const forward = direction > 0;
    stop.current?.();
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches && paper.current?.naturalWidth) {
      // A fast first turn can interrupt the lift. Measure the settled page
      // before printing its type onto the mesh.
      spread.current!.getAnimations().forEach((action) => action.finish());
      stop.current = turnLeaf(
        spread.current!,
        leaf.current!,
        doc,
        paper.current,
        forward,
        index,
        target,
      );
    }
    // Preserve PageUp/PageDown when the active edge becomes disabled.
    const active = document.activeElement;
    if (
      doc.contains(active) ||
      (spread.current?.contains(active) && (target === 0 || target === end))
    )
      spread.current?.closest("dialog")?.focus();
    setIndex(target);
    play("open", forward ? 0.33 : -0.33, forward ? 1.18 : 0.97, 0.68);
    return true;
  }
  useImperativeHandle(ref, () => ({ move }));
  return (
    <div
      className="folio"
      data-binding={skill.binding}
      ref={spread}
      onWheel={(event) => {
        if (event.ctrlKey || event.metaKey) return;
        const tick = performance.now();
        const gesture = wheel.current;
        const gap = tick - gesture.last;
        gesture.last = tick;
        if (tick < gesture.until || (gap < 100 && gesture.until && tick - gesture.until < 320))
          return;
        if (gap > 180) gesture.distance = 0;
        const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
        gesture.distance += delta * (event.deltaMode === 0 ? 1 : 30);
        if (Math.abs(gesture.distance) < 45) return;
        move(Math.sign(gesture.distance));
        gesture.distance = 0;
        gesture.until = tick + 580;
      }}
    >
      <img
        ref={paper}
        src={`/media/skills/${skill.binding}-spread.webp`}
        alt=""
        draggable="false"
        className="folio-paper"
      />
      <div className="folio-window">
        <article ref={type} className="manuscript" aria-label={`${skill.title} manuscript`}>
          <div className="frontispiece" inert={index !== 0}>
            <div className="impression">
              <img src={`/media/skills/${skill.binding}-seal.webp`} alt="" draggable="false" />
            </div>
            <h2 id="skill-title" aria-label={skill.title}>
              {Array.from(skill.title).map((letter, i) => (
                <span aria-hidden="true" key={i}>
                  {letter === " " ? "\u00a0" : letter}
                </span>
              ))}
            </h2>
            <p className="signature">by {skill.author}</p>
            <div className="printer-mark" aria-hidden="true">
              ✦
            </div>
            <p className="preface">{skill.description}</p>
            <TrySkill skill={skill} play={play} />
          </div>
          <Manuscript skill={skill} />
        </article>
      </div>
      {index > 0 && index === end && endpaper && (
        <div className="endpaper" aria-hidden="true">
          <img src={`/media/skills/${skill.binding}-seal.webp`} alt="" />
          Finis
        </div>
      )}
      <div className="page-edges">
        <button
          type="button"
          aria-label="Previous page"
          disabled={index === 0}
          onClick={() => move(-1)}
        >
          <ArrowLeft size={17} /> Back
        </button>
        <button
          type="button"
          aria-label="Next page"
          disabled={index >= end}
          onClick={() => move(1)}
        >
          Turn page <ArrowRight size={17} />
        </button>
      </div>
      <canvas aria-hidden="true" ref={leaf} />
    </div>
  );
}

// Adjacent columns remain in the DOM for selection and screen readers.
// Only the links that share the visible spread belong in its tab order.
function updateLinks(doc: HTMLElement) {
  const links = doc.querySelectorAll<HTMLAnchorElement>(".verses a");
  if (!links.length) return;
  const page = doc.parentElement!.getBoundingClientRect();
  links.forEach((link) => {
    link.tabIndex = Array.from(link.getClientRects()).some(
      (rect) => rect.left < page.right && rect.right > page.left,
    )
      ? 0
      : -1;
  });
}

function TrySkill({ skill, play }: { skill: Skill; play: Play }) {
  const [simple, setSimple] = useState(false);
  if (skill.binding === "lyre")
    return (
      <div className="skill-demo">
        {(["glass", "quill", "comet"] as const).map((cue) => (
          <button type="button" key={cue} aria-label={`Play ${cue}`} onClick={() => play(cue)}>
            <PlayIcon size={13} /> {cue}
          </button>
        ))}
      </div>
    );
  return (
    <div className="skill-demo">
      <span aria-live="polite" key={String(simple)}>
        {simple ? "We need more time." : "We are currently in need of additional time."}
      </span>
      <button
        type="button"
        aria-label={simple ? "Restore sentence" : "Simplify sentence"}
        onClick={() => {
          setSimple(!simple);
          play("quill", 0, simple ? 0.85 : 1.3);
        }}
      >
        <Feather size={16} /> {simple ? "Undo" : "Simplify"}
      </button>
    </div>
  );
}
