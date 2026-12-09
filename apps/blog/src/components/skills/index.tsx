import { ArrowDown, ArrowLeft, ArrowUpRight, BookOpen, Text, Volume2, VolumeX } from "lucide-react";
import { type CSSProperties, type PointerEvent, useRef, useState } from "react";
import { skills, type Skill } from "./catalog";
import { SkillReader } from "./reader";
import { useShelfSound } from "./sound";
import "./style.css";

export type SkillsView = "scene" | "plain";

export function SkillsPage({
  view,
  onViewChange,
}: {
  view: SkillsView;
  onViewChange: (view: SkillsView) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const scenery = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<Skill>(skills[0]);
  const plain = view === "plain";
  const sound = useShelfSound(plain);

  function openSkill(skill: Skill) {
    setSelected(skill);
    dialog.current?.showModal();
    sound.play("open");
  }

  function moveScene(event: PointerEvent<HTMLElement>) {
    if (
      event.pointerType !== "mouse" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const bounds = event.currentTarget.getBoundingClientRect();
    scenery.current?.style.setProperty(
      "--drift-x",
      `${((event.clientX - bounds.left) / bounds.width - 0.5) * -12}px`,
    );
    scenery.current?.style.setProperty(
      "--drift-y",
      `${((event.clientY - bounds.top) / bounds.height - 0.5) * -8}px`,
    );
  }

  return (
    <div className={`skills-page${plain ? " skills-plain" : ""}`}>
      <header className="skills-header">
        <a href="/" className="skills-brand" aria-label="caulk.lol home">
          caulk.lol<span aria-hidden="true">✳</span>
        </a>
        <div className="skills-switch" role="group" aria-label="Page view">
          <button type="button" aria-pressed={!plain} onClick={() => onViewChange("scene")}>
            <BookOpen size={14} aria-hidden="true" />
            Scene
          </button>
          <button type="button" aria-pressed={plain} onClick={() => onViewChange("plain")}>
            <Text size={15} aria-hidden="true" />
            Plaintext
          </button>
        </div>
      </header>

      <main>
        <section
          className="skills-hero"
          aria-labelledby="shelf-title"
          onPointerMove={plain ? undefined : moveScene}
          onPointerLeave={() => {
            scenery.current?.style.setProperty("--drift-x", "0px");
            scenery.current?.style.setProperty("--drift-y", "0px");
          }}
        >
          <div className="skills-intro">
            <p className="skills-label">Collected by Zero Caulk</p>
            <h1 id="shelf-title">The skill shelf.</h1>
            <p className="skills-description">A few things worth teaching your agent.</p>
            {!plain && (
              <button
                type="button"
                className="skills-open"
                aria-label="Open Write Simply"
                onClick={() => openSkill(skills[0])}
              >
                Open the book <ArrowUpRight size={18} aria-hidden="true" />
              </button>
            )}
          </div>
          {!plain && (
            <>
              <div className="skills-scenery" ref={scenery}>
                <div className="skills-desk">
                  <img
                    src="/media/skills/library.webp"
                    width={1536}
                    height={1024}
                    alt=""
                    fetchPriority="high"
                  />
                  {skills
                    .filter((skill) => skill.object)
                    .map((skill) => (
                      <button
                        key={skill.id}
                        type="button"
                        className="skills-book"
                        data-object={skill.object}
                        aria-label={`Open ${skill.title} from the ${skill.object}`}
                        onClick={() => openSkill(skill)}
                      >
                        <span className="skills-book-mark">
                          <skill.mark size={20} aria-hidden="true" />
                        </span>
                        <span>
                          {skill.title} <ArrowUpRight size={12} aria-hidden="true" />
                        </span>
                      </button>
                    ))}
                </div>
                <div className="skills-motes" aria-hidden="true">
                  {Array.from({ length: 9 }, (_, index) => (
                    <i key={index} style={{ "--mote": index } as CSSProperties} />
                  ))}
                </div>
              </div>
              <div className="skills-hero-bottom">
                <button
                  type="button"
                  className="skills-sound"
                  aria-label="Shelf sound"
                  aria-pressed={sound.enabled}
                  onClick={sound.toggle}
                >
                  {sound.enabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
                  Sound {sound.enabled ? "on" : "off"}
                </button>
                <audio ref={sound.player} preload="none" />
                <a href="#collection">
                  Browse the shelf <ArrowDown size={14} aria-hidden="true" />
                </a>
              </div>
            </>
          )}
        </section>

        <section className="skills-collection" id="collection" aria-labelledby="collection-title">
          <div className="skills-collection-heading">
            <h2 id="collection-title">The collection</h2>
            <span className="skills-label">
              {String(skills.length).padStart(2, "0")} skill{skills.length === 1 ? "" : "s"}
            </span>
          </div>
          <ol className="skills-list">
            {skills.map((skill, index) => (
              <li key={skill.id}>
                <span className="skills-number">{String(index + 1).padStart(2, "0")}</span>
                {!plain && (
                  <button
                    type="button"
                    className="skill-volume"
                    data-binding={skill.binding}
                    aria-label={`Open ${skill.title} book`}
                    onClick={() => openSkill(skill)}
                  >
                    <span className="skill-volume-cover">
                      <span>{skill.category}</span>
                      <strong>{skill.title}</strong>
                      <skill.mark size={26} strokeWidth={1} aria-hidden="true" />
                      <span>{skill.author}</span>
                    </span>
                  </button>
                )}
                <div className="skills-entry">
                  <span className="skills-label">{skill.category}</span>
                  <h3>
                    <button
                      type="button"
                      aria-label={`Open ${skill.title}`}
                      onClick={() => openSkill(skill)}
                    >
                      {skill.title}
                      <ArrowUpRight size={20} aria-hidden="true" />
                    </button>
                  </h3>
                  <p>{skill.description}</p>
                  <div className="skills-entry-bottom">
                    <span>by {skill.author}</span>
                    <a href={skill.source} target="_blank" rel="noreferrer">
                      Source <ArrowUpRight size={12} aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <footer className="skills-footer">
        <a href="/">
          <ArrowLeft size={14} aria-hidden="true" />
          Back to caulk.lol
        </a>
        <a href="https://skills.kitlangton.com" target="_blank" rel="noreferrer">
          Inspired by Kit <ArrowUpRight size={12} aria-hidden="true" />
        </a>
      </footer>
      <SkillReader
        skill={selected}
        dialogRef={dialog}
        onCopy={() => sound.play("copy")}
        onClose={() => sound.play("close")}
      />
    </div>
  );
}
