import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Feather,
  Play as PlayIcon,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { type RefObject, useRef, useState } from "react";
import { installCommand, skills, type Skill } from "./catalog";
import type { Play } from "./mixer";

/** A native modal supplies focus trapping, Escape, and focus restoration. */
export function SkillReader({
  skill,
  dialogRef,
  illustrated,
  onTurn,
  sound,
  onCopy,
  onClose,
}: {
  skill: Skill;
  illustrated: boolean;
  dialogRef: RefObject<HTMLDialogElement | null>;
  onTurn: (next: Skill) => void;
  sound: { play: Play; enabled: boolean; toggle: () => void };
  onCopy: () => void;
  onClose: () => void;
}) {
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">("idle");

  const touch = useRef<{ x: number; y: number } | null>(null);
  const page = skills.indexOf(skill);
  function turn(direction: number) {
    setCopyStatus("idle");
    onTurn(skills[(page + direction + skills.length) % skills.length]);
    dialogRef.current?.scrollTo(0, 0);
    sound.play("open", direction * 0.42, direction === 1 ? 1.14 : 0.91);
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(installCommand(skill));
      setCopyStatus("copied");
      onCopy();
    } catch {
      setCopyStatus("error");
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="skill-reader"
      aria-labelledby="skill-title"
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const { left, top, bottom, right } = event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < left ||
          event.clientX > right ||
          event.clientY < top ||
          event.clientY > bottom
        )
          event.currentTarget.close();
      }}
      onKeyDown={(event) => {
        if (!illustrated || event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
          event.preventDefault();
          turn(event.key === "ArrowRight" ? 1 : -1);
        }
      }}
      onTouchStart={(event) => {
        const finger = event.touches[0];
        touch.current =
          event.touches.length === 1 ? { x: finger.clientX, y: finger.clientY } : null;
      }}
      onTouchEnd={(event) => {
        if (!illustrated || !touch.current) return;
        const finger = event.changedTouches[0];
        const dx = finger.clientX - touch.current.x;
        const dy = finger.clientY - touch.current.y;
        touch.current = null;
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.7) turn(dx < 0 ? 1 : -1);
      }}
      onClose={() => {
        setCopyStatus("idle");
        onClose();
      }}
    >
      <div className="skill-reader-top">
        {illustrated ? (
          <div className="reader-pages">
            <button type="button" aria-label="Previous skill" onClick={() => turn(-1)}>
              <ChevronLeft size={17} />
            </button>
            <span className="skills-label" aria-live="polite">
              {page + 1} / {skills.length}
            </span>
            <button type="button" aria-label="Next skill" onClick={() => turn(1)}>
              <ChevronRight size={17} />
            </button>
          </div>
        ) : (
          <span className="skills-label">{skill.category}</span>
        )}
        {illustrated && (
          <button
            type="button"
            className="skills-sound"
            aria-label="Reader sound"
            aria-pressed={sound.enabled}
            onClick={sound.toggle}
          >
            {sound.enabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
        )}
        <button
          type="button"
          className="skill-close"
          aria-label="Close skill"
          onClick={() => dialogRef.current?.close()}
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <div className="skill-reader-body" key={skill.id}>
        {illustrated && (
          <img className="skill-ornament" src={skill.art} width={60} height={60} alt="" />
        )}
        <h2 id="skill-title">{skill.title}</h2>
        <p className="skill-byline">by {skill.author}</p>
        <p className="skill-reader-description">{skill.about}</p>
        {illustrated && <TrySkill skill={skill} play={sound.play} />}
        <ol className="skill-principles">
          {skill.principles.map(([title, description], index) => (
            <li key={title}>
              <span aria-hidden="true">0{index + 1}</span>
              <div>
                <h3>{title}</h3>
                <p>{description}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="skill-reader-actions">
          <a href={skill.raw} target="_blank" rel="noreferrer">
            Read the skill <ArrowUpRight size={16} aria-hidden="true" />
          </a>
          <a href={skill.source} target="_blank" rel="noreferrer">
            View source <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </div>
        <section className="skill-install" aria-label="Install this skill">
          <button type="button" onClick={copy}>
            {copyStatus === "copied" ? (
              <Check size={15} aria-hidden="true" />
            ) : (
              <Copy size={15} aria-hidden="true" />
            )}
            Copy install command
          </button>
          <p>
            Run from your project’s root. Saves to <span>.agents/skills/{skill.id}/SKILL.md</span>.
          </p>
          <details open={copyStatus === "error" ? true : undefined}>
            <summary>Show command</summary>
            <code>{installCommand(skill)}</code>
          </details>
          <p role="status" className="skill-copy-status">
            {copyStatus === "copied" && "Copied. Paste it in your project’s terminal."}
            {copyStatus === "error" && "Clipboard unavailable. Select and copy the command below."}
          </p>
        </section>
      </div>
    </dialog>
  );
}

function TrySkill({ skill, play }: { skill: Skill; play: Play }) {
  const [simple, setSimple] = useState(false);
  if (skill.id === "walzer")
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
      <span aria-live="polite">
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
        <Feather size={15} /> {simple ? "Undo" : "Simplify"}
      </button>
    </div>
  );
}
