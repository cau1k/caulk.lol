import { ArrowUpRight, Check, Copy, X } from "lucide-react";
import { type RefObject, useState } from "react";
import { installCommand, type Skill } from "./catalog";

/** A native modal supplies focus trapping, Escape, and focus restoration. */
export function SkillReader({
  skill,
  dialogRef,
  illustrated,
  onCopy,
  onClose,
}: {
  skill: Skill;
  illustrated: boolean;
  dialogRef: RefObject<HTMLDialogElement | null>;
  onCopy: () => void;
  onClose: () => void;
}) {
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">("idle");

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
      onClose={() => {
        setCopyStatus("idle");
        onClose();
      }}
    >
      <div className="skill-reader-top">
        <span className="skills-label">{skill.category}</span>
        <button
          type="button"
          className="skill-close"
          aria-label="Close skill"
          onClick={() => dialogRef.current?.close()}
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <div className="skill-reader-body">
        {illustrated && (
          <img className="skill-ornament" src={skill.art} width={60} height={60} alt="" />
        )}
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
