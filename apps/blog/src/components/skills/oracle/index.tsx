import { ArrowRight, ChevronRight, RotateCcw, Zap } from "lucide-react";
import { type MouseEvent, useEffect, useRef, useState } from "react";
import { type Skill, skills } from "../catalog";
import type { ShelfCue } from "../sound";
import { posterImpact, type ScreenPoint } from "./impact";
import type { OracleInput } from "./renderer";
import "./oracle.css";

// Jupiter holds exactly two modeled gifts. New books belong to the shelf,
// and must not add overlapping buttons to the two hands.
const gifts = ["write-simply", "walzer"].map((id) => skills.find((skill) => skill.id === id)!);

export function Oracle({
  openSkill,
  reading,
  play,
  speechLevel,
}: {
  openSkill: (skill: Skill) => void;
  reading: boolean;
  speechLevel: () => number;
  play: (cue: ShelfCue, pan?: number, rate?: number) => void;
}) {
  const [phase, setPhase] = useState<"gate" | "summon">("gate");
  const [skip, setSkip] = useState(false);
  const [invoking, setInvoking] = useState<string | null>(null);
  const stage = useRef<HTMLElement>(null);
  const still = useRef<HTMLImageElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const firstCard = useRef<HTMLButtonElement>(null),
    approachButton = useRef<HTMLButtonElement>(null);
  const input = useRef<OracleInput>({
    summoned: false,
    strikes: 0,
    target: null,
    icons: [],
    held: false,
    invoking: false,
    choice: -1,
    startedAt: 0,
    onArrival: null,
    aim: 0,
    pointerX: 0,
    pointerY: 0,
    paused: false,
    onThunder: () => {},
    pick: null,
    speechLevel,
  });
  useEffect(() => {
    input.current.onThunder = (side) => play("distant", side);
    input.current.paused = reading;
  }, [play, reading]);

  // The poster is rendered from the same model. Reduced motion keeps that pose
  // and the entire playable menu, without starting a WebGL context.
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    let stop: (() => void) | undefined;
    let controller: AbortController;
    function sync() {
      controller?.abort();
      stop?.();
      stop = undefined;
      if (preference.matches || !el) {
        input.current.onArrival?.();
        return;
      }
      controller = new AbortController();
      const { signal } = controller;
      void import("./renderer")
        .then(async ({ mountOracle }) => {
          signal.throwIfAborted();
          const dispose = await mountOracle(el, input.current, signal);
          if (signal.aborted) dispose();
          else stop = dispose;
        })
        .catch((error: unknown) => {
          if (!signal.aborted) console.warn("Oracle renderer could not start", error);
        });
    }
    sync();
    preference.addEventListener("change", sync);
    return () => {
      controller?.abort();
      stop?.();
      preference.removeEventListener("change", sync);
      input.current.onArrival = null;
    };
  }, []);

  function summon(instant: boolean, keyboard = false) {
    setSkip(instant);
    input.current.summoned = true;
    if (!instant) {
      input.current.target = null;
      input.current.strikes++;
      play("summon");
    }
    setPhase("summon");
    if (keyboard) requestAnimationFrame(() => firstCard.current?.focus({ preventScroll: true }));
  }
  function replay() {
    input.current.onArrival = null;
    input.current.choice = -1;
    input.current.invoking = false;
    input.current.held = false;
    setInvoking(null);
    input.current.summoned = false;
    input.current.aim = 0;
    setPhase("gate");
    setSkip(false);
    requestAnimationFrame(() => approachButton.current?.focus({ preventScroll: true }));
  }
  function pointAt(x: number, y: number): ScreenPoint {
    const bounds = stage.current!.getBoundingClientRect();
    return { x: (x - bounds.left) / bounds.width, y: 1 - (y - bounds.top) / bounds.height };
  }
  function strike(event: MouseEvent<HTMLButtonElement>, direct: boolean) {
    if (input.current.invoking || !still.current) return;
    const point = direct && event.detail ? pointAt(event.clientX, event.clientY) : null;
    const target = input.current.pick
      ? input.current.pick(point)
      : posterImpact(still.current, point);
    const rate = 0.92 + 0.16 * Math.random();
    // Return stroke lands at 0.124 bars in the 110 BPM thunder score.
    input.current.target = { ...target, returnAfter: (0.124 * 4 * 60) / (110 * rate) };
    input.current.strikes++;
    const pan = target.x * 2 - 1;
    play(target.onActor ? "strikeJupiter" : "thunder", pan, rate);
  }
  function choose(skill: Skill, index: number, button: HTMLButtonElement) {
    if (input.current.invoking) return;
    button.focus({ preventScroll: true });
    if (
      !host.current?.hasAttribute("data-ready") ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      openSkill(skill);
      return;
    }
    const bounds = button.getBoundingClientRect();
    input.current.target = pointAt(
      bounds.left + bounds.width * 0.5,
      bounds.top + bounds.height * 0.5,
    );
    input.current.strikes++;
    input.current.held = true;
    input.current.invoking = true;
    input.current.choice = index;
    input.current.startedAt = performance.now();
    input.current.paused = false;
    setInvoking(skill.id);
    play(skill.id === "walzer" ? "invoke" : "quill", (input.current.target?.x ?? 0.5) * 2 - 1);
    input.current.onArrival = () => {
      input.current.onArrival = null;
      // The native dialog now owns input. Unlock the relic here so the first click
      // after close is accepted even before React receives the native close event.
      input.current.paused = true;
      input.current.invoking = false;
      input.current.held = button.matches(":focus-visible");
      setInvoking(null);
      openSkill(skill);
    };
  }

  return (
    <section
      ref={stage}
      className="oracle"
      aria-label="Jupiter’s oracle"
      data-phase={phase}
      data-invoking={invoking ?? undefined}
      data-skip={skip || undefined}
      onPointerMove={(event) => {
        if (event.pointerType !== "mouse") return;
        const rect = event.currentTarget.getBoundingClientRect();
        input.current.pointerX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        input.current.pointerY = ((event.clientY - rect.top) / rect.height) * 2 - 1;
      }}
      onPointerLeave={() => {
        input.current.pointerX = 0;
        input.current.pointerY = 0;
      }}
    >
      <div className="oracle-sky" aria-hidden="true" />
      <div className="oracle-stage" ref={host} aria-hidden="true">
        <picture className="oracle-still">
          <source media="(max-aspect-ratio: 4/5)" srcSet="/media/skills/idol-tall.webp" />
          <img ref={still} fetchPriority="high" src="/media/skills/idol.webp" alt="" />
        </picture>
      </div>
      <div className="oracle-grain" aria-hidden="true" />
      <button
        type="button"
        className="oracle-field"
        tabIndex={-1}
        aria-label="Cast lightning on the scene"
        onClick={(e) => strike(e, true)}
      />
      {phase === "summon" && (
        <div className="oracle-gifts" aria-label="Skills">
          {gifts.map((skill, index) => (
            <button
              key={skill.id}
              type="button"
              ref={(button) => {
                input.current.icons[index] = button;
                if (index === 0) firstCard.current = button;
                if (button) button.ontouchend = tapRelic;
              }}
              className="oracle-card"
              data-chosen={invoking === skill.id || undefined}
              aria-label={`Open ${skill.title}`}
              title={skill.title}
              onPointerEnter={(e) => {
                if (!e.isPrimary) return;
                input.current.held = true;
                input.current.aim = index === 0 ? -1 : 1;
              }}
              onPointerLeave={() => {
                if (input.current.invoking) return;
                input.current.held = false;
                input.current.aim = 0;
              }}
              onFocus={(e) => {
                if (!e.currentTarget.matches(":focus-visible")) return;
                input.current.held = true;
                input.current.aim = index === 0 ? -1 : 1;
              }}
              onBlur={() => {
                if (input.current.invoking) return;
                input.current.held = false;
                input.current.aim = 0;
              }}
              onClick={(event) => choose(skill, index, event.currentTarget)}
            >
              <img className="oracle-icon" src={skill.art} alt="" draggable={false} />
            </button>
          ))}
        </div>
      )}
      <div className="oracle-speech" key={phase}>
        <div className="oracle-speaker">
          <i aria-hidden="true" />
          Jupiter Tonans
          <i aria-hidden="true" />
        </div>
        <h1>{phase === "gate" ? "You seek the arts?" : "Choose your skill."}</h1>
        {phase === "gate" ? (
          <button
            ref={approachButton}
            className="oracle-command"
            type="button"
            onClick={(e) => summon(false, e.detail === 0)}
          >
            <Zap size={17} aria-hidden="true" /> Approach Jupiter{" "}
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        ) : (
          <button className="oracle-command" type="button" onClick={(e) => strike(e, false)}>
            <Zap size={16} aria-hidden="true" />
            Call lightning
          </button>
        )}
      </div>
      <footer className="oracle-foot">
        <a href="https://skills.kitlangton.com" target="_blank" rel="noreferrer">
          Inspired by Kit
        </a>
        {phase === "gate" ? (
          <button type="button" onClick={(e) => summon(true, e.detail === 0)}>
            Skip intro <ArrowRight size={14} />
          </button>
        ) : (
          <button type="button" onClick={replay}>
            <RotateCcw size={13} /> Replay encounter
          </button>
        )}
      </footer>
    </section>
  );
}

// The browser hit-tests again for a touch's delayed click. A moving relic can
// leave that spot and turn the tap into a background strike. Use a native
// touchend listener so preventDefault can suppress that second hit test.
function tapRelic(event: TouchEvent) {
  const button = event.currentTarget;
  if (!(button instanceof HTMLButtonElement) || !event.cancelable) return;
  event.preventDefault();
  if (event.touches.length || event.changedTouches.length !== 1) return;
  const finger = event.changedTouches[0];
  if (button.contains(document.elementFromPoint(finger.clientX, finger.clientY))) button.click();
}
