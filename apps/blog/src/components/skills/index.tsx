import { ArrowLeft, ArrowUpRight, BookOpen, Text, Volume2, VolumeX } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Archive } from "./archive";
import { skills, type Skill } from "./catalog";
import { Oracle } from "./oracle";
import { SkillReader } from "./reader";
import { useShelfSound } from "./sound";
import "./style.css";

export function SkillsPage({ view }: { view: "scene" | "plain" }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const origin = useRef<DOMRect | null>(null);
  const [selected, setSelected] = useState<Skill>(skills[0]);
  const [reading, setReading] = useState(false);
  const plain = view === "plain";
  const [room, setRoom] = useState<"archive" | "temple">("archive");
  const [seen, setSeen] = useState(new Set<string>());
  const sound = useShelfSound(plain, reading, room === "temple");
  const shortcut = useEffectEvent((event: KeyboardEvent) => {
    if (
      !event.repeat &&
      !event.altKey &&
      !event.metaKey &&
      !event.ctrlKey &&
      event.key.toLowerCase() === "m"
    )
      sound.toggle();
  });
  useEffect(() => {
    if (plain) return;
    const onKey = (event: KeyboardEvent) => shortcut(event);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [plain]);

  function selectSkill(skill: Skill) {
    setSeen((previous) => new Set(previous).add(skill.id));
    setSelected(skill);
  }
  function openSkill(skill: Skill) {
    const book = document.activeElement?.closest(".archive-book");
    origin.current = book?.getBoundingClientRect() ?? null;
    selectSkill(skill);
    setReading(true);
    dialog.current?.showModal();
    dialog.current?.scrollTo(0, 0);
    sound.play("open");
  }
  return (
    <div className={`skills-page ${plain ? "skills-plain" : "skills-game"}`}>
      <header className="skills-header">
        <a href="/" className="skills-brand" aria-label="caulk.lol home">
          {!plain && (
            <svg
              viewBox="0 0 32 28"
              width="32"
              height="28"
              fill="none"
              aria-hidden="true"
              shapeRendering="crispEdges"
            >
              <path d="M1 6h6v2H3v14h9v2H1zm30 0h-6v2h4v14h-9v2h11zM12 24h8v2h-8z" fill="#bd792f" />
              <path
                d="M5 4h6v2H7v12h5v2H5zm22 0h-6v2h4v12h-5v2h7zM11 6h2v2h-2zm10 0h-2v2h2zM12 20h3V10h2v10h3v2h-8z"
                fill="#ffe09c"
              />
              <path d="M15 0h2v3h2v2h-2v3h-2V5h-2V3h2z" fill="#79f7ef" />
            </svg>
          )}
          caulk.lol
        </a>
        <div className="skills-controls">
          {room === "temple" && (
            <button
              type="button"
              className="archive-back"
              aria-label="Back to archive"
              onClick={() => setRoom("archive")}
            >
              <ArrowLeft size={16} /> <span>Archive</span>
            </button>
          )}
          {!plain && (
            <button
              type="button"
              className="skills-sound"
              aria-label="Shelf sound"
              aria-pressed={sound.enabled}
              title={sound.enabled ? "Mute sound" : "Enable sound"}
              onClick={sound.toggle}
            >
              {sound.enabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
              <span>Sound {sound.enabled ? "on" : "off"}</span>
            </button>
          )}
          <nav className="skills-switch" aria-label="Page view">
            {plain && (
              <a href="?view=scene">
                <BookOpen size={14} /> Scene
              </a>
            )}
            <a href="?view=plain" aria-current={plain ? "page" : undefined}>
              <Text size={15} /> Plaintext
            </a>
          </nav>
        </div>
      </header>
      <main>
        {plain ? (
          <>
            <section className="skills-hero">
              <div className="skills-intro">
                <p className="skills-label">Collected by Zero Caulk</p>
                <h1>The skill shelf.</h1>
                <p className="skills-description">A few things worth teaching your agent.</p>
              </div>
            </section>
            <section className="skills-collection" aria-labelledby="collection-title">
              <div className="skills-collection-heading">
                <h2 id="collection-title">The collection</h2>
                <span>{skills.length} skills</span>
              </div>
              <ol className="skills-list">
                {skills.map((skill, index) => (
                  <li key={skill.id}>
                    <span className="skills-number">{String(index + 1).padStart(2, "0")}</span>
                    <div className="skills-entry">
                      <span className="skills-label">{skill.category}</span>
                      <h3>
                        <button
                          type="button"
                          aria-label={`Open ${skill.title}`}
                          onClick={() => openSkill(skill)}
                        >
                          {skill.title}
                          <ArrowUpRight size={18} />
                        </button>
                      </h3>
                      <p>{skill.description}</p>
                      <div className="skills-entry-bottom">
                        <span>by {skill.author}</span>
                        <a href={skill.source} target="_blank" rel="noreferrer">
                          Source <ArrowUpRight size={12} />
                        </a>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          </>
        ) : room !== "temple" ? (
          <Archive
            speak={sound.speak}
            speechLevel={sound.speechLevel}
            visitTemple={() => setRoom("temple")}
            seen={seen}
            openSkill={openSkill}
            selected={selected}
            reading={reading}
            play={sound.play}
          />
        ) : (
          <Oracle
            openSkill={openSkill}
            reading={reading}
            play={sound.play}
            speechLevel={sound.speechLevel}
          />
        )}
      </main>
      {plain && (
        <footer className="skills-footer">
          <a href="/">
            <ArrowLeft size={14} />
            Back to caulk.lol
          </a>
          <a href="https://skills.kitlangton.com" target="_blank" rel="noreferrer">
            Inspired by Kit <ArrowUpRight size={12} />
          </a>
        </footer>
      )}
      <SkillReader
        reading={reading}
        origin={origin}
        skill={selected}
        illustrated={!plain}
        dialogRef={dialog}
        onTurn={selectSkill}
        sound={sound}
        onCopy={() => sound.play("copy")}
        onClose={() => {
          if (dialog.current?.open) return;
          setReading(false);
          sound.play("close");
        }}
      />
    </div>
  );
}
