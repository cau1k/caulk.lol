import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ChevronDown,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { type RefObject, useRef, useState } from "react";
import { installCommand, skills, type Skill } from "./catalog";
import { Folio, type Pages } from "./folio";
import type { Play } from "./mixer";

/** A native modal supplies focus trapping, Escape, and focus restoration. */
export function SkillReader({
  skill,
  reading,
  origin,
  dialogRef,
  illustrated,
  onTurn,
  sound,
  onCopy,
  onClose,
}: {
  skill: Skill;
  reading: boolean;
  origin: RefObject<DOMRect | null>;
  illustrated: boolean;
  dialogRef: RefObject<HTMLDialogElement | null>;
  onTurn: (next: Skill) => void;
  sound: { play: Play; enabled: boolean; toggle: () => void };
  onCopy: () => void;
  onClose: () => void;
}) {
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">("idle");

  const pages = useRef<Pages>(null);
  const command = useRef<HTMLDetailsElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const page = skills.indexOf(skill);
  function turn(direction: number) {
    if (dialogRef.current?.querySelector(".folio")?.contains(document.activeElement))
      dialogRef.current.focus();
    setCopyStatus("idle");
    onTurn(skills[(page + direction + skills.length) % skills.length]);
    dialogRef.current?.scrollTo(0, 0);
    sound.play("open", direction * 0.42, direction === 1 ? 1.14 : 0.91);
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(installCommand(skill));
      if (command.current) command.current.open = false;
      setCopyStatus("copied");
      onCopy();
    } catch {
      if (command.current) command.current.open = true;
      setCopyStatus("error");
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="skill-reader"
      aria-label={skill.title}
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
        if (event.key === "PageDown" || event.key === "PageUp") {
          event.preventDefault();
          pages.current?.move(event.key === "PageDown" ? 1 : -1);
        }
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
        if (Math.abs(dx) <= 60 || Math.abs(dx) <= Math.abs(dy) * 1.7) return;
        const direction = dx < 0 ? 1 : -1;
        if (!pages.current?.move(direction)) turn(direction);
      }}
      onClose={() => {
        setCopyStatus("idle");
        onClose();
      }}
    >
      <div className="skill-reader-top">
        {illustrated ? (
          <nav className="reader-pages" aria-label="Browse skills">
            <button type="button" aria-label="Previous skill" onClick={() => turn(-1)}>
              <ChevronLeft size={17} />
            </button>
            <span aria-live="polite">{skill.category}</span>
            <button type="button" aria-label="Next skill" onClick={() => turn(1)}>
              <ChevronRight size={17} />
            </button>
          </nav>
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
      {illustrated ? (
        reading && (
          <Folio key={skill.id} ref={pages} skill={skill} play={sound.play} origin={origin} />
        )
      ) : (
        <div className="skill-reader-body">
          <h2 id="skill-title">{skill.title}</h2>
          <p className="skill-byline">by {skill.author}</p>
          <p className="skill-reader-description">{skill.about}</p>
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
        </div>
      )}
      <div className="reader-resources" key={skill.raw}>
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
          <details
            ref={command}
            onToggle={(event) => {
              if (event.currentTarget.open && copyStatus === "copied") setCopyStatus("idle");
            }}
          >
            <summary aria-label="Show command">
              {illustrated ? <ChevronDown size={15} /> : "Show command"}
            </summary>
            <div className="install-popover">
              {copyStatus === "error" && (
                <p role="status">Clipboard unavailable. Select and copy the command below.</p>
              )}
              <p>
                Run from your project’s root. Saves to{" "}
                <span>.agents/skills/{skill.id}/SKILL.md</span>.
              </p>
              <code>{installCommand(skill)}</code>
            </div>
          </details>
          {copyStatus === "copied" && (
            <p role="status" className="skill-copy-status">
              Copied. Paste it in your project’s terminal.
            </p>
          )}
        </section>
      </div>
    </dialog>
  );
}
