import { ArrowRight, ChevronRight, RotateCcw, Zap } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { type Skill, skills } from "../catalog";
import type { ShelfCue } from "../sound";
import type { OracleInput } from "./renderer";
import "./oracle.css";

export function Oracle({
  openSkill,
  reading,
  play,
}: {
  openSkill: (skill: Skill) => void;
  reading: boolean;
  play: (cue: ShelfCue) => void;
}) {
  const [phase, setPhase] = useState<"gate" | "summon">("gate");
  const [skip, setSkip] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const firstCard = useRef<HTMLButtonElement>(null),
    approachButton = useRef<HTMLButtonElement>(null);
  const input = useRef<OracleInput>({
    summoned: false,
    strikes: 0,
    aim: 0,
    pointerX: 0,
    pointerY: 0,
    paused: false,
    onThunder: () => {},
  });
  useEffect(() => {
    input.current.onThunder = () => play("thunder");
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
      if (preference.matches || !el) return;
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
    };
  }, []);

  function summon(instant: boolean) {
    setSkip(instant);
    input.current.summoned = true;
    if (!instant) {
      input.current.strikes++;
      play("summon");
    }
    setPhase("summon");
    requestAnimationFrame(() => firstCard.current?.focus({ preventScroll: true }));
  }
  function replay() {
    input.current.summoned = false;
    input.current.aim = 0;
    setPhase("gate");
    setSkip(false);
    requestAnimationFrame(() => approachButton.current?.focus({ preventScroll: true }));
  }
  function strike() {
    input.current.strikes++;
    play("thunder");
  }

  return (
    <section
      className="oracle"
      aria-label="Jupiter’s oracle"
      data-phase={phase}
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
          <img fetchPriority="high" src="/media/skills/idol.webp" alt="" />
        </picture>
      </div>
      <div className="oracle-grain" aria-hidden="true" />
      {phase === "summon" && (
        <div className="oracle-gifts" aria-label="Skills">
          {skills.map((skill, index) => (
            <button
              key={skill.id}
              type="button"
              ref={index === 0 ? firstCard : undefined}
              className="oracle-card"
              aria-label={`Open ${skill.title}`}
              onPointerEnter={() => {
                input.current.aim = index === 0 ? -1 : 1;
              }}
              onPointerLeave={() => {
                input.current.aim = 0;
              }}
              onFocus={() => {
                input.current.aim = index === 0 ? -1 : 1;
              }}
              onBlur={() => {
                input.current.aim = 0;
              }}
              onClick={() => openSkill(skill)}
            >
              <span className="oracle-card-face">
                <span className="oracle-card-art">
                  <img src={skill.art} alt="" />
                </span>
                <span className="oracle-card-type">{skill.category}</span>
                <strong>{skill.title}</strong>
                <span className="oracle-card-rule" aria-hidden="true">
                  ◆
                </span>
              </span>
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
            onClick={() => summon(false)}
          >
            <Zap size={17} aria-hidden="true" /> Approach Jupiter{" "}
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        ) : (
          <button className="oracle-command" type="button" onClick={strike}>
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
          <button type="button" onClick={() => summon(true)}>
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
