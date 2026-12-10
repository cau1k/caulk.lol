import { ArrowLeft, ArrowUpRight, BookOpen, Text, Volume2, VolumeX, Zap } from "lucide-react";
import { useRef, useState } from "react";
import { skills, type Skill } from "./catalog";
import { Oracle } from "./oracle";
import { SkillReader } from "./reader";
import { useShelfSound } from "./sound";
import "./style.css";

export function SkillsPage({ view }: { view: "scene" | "plain" }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<Skill>(skills[0]);
  const [reading, setReading] = useState(false);
  const plain = view === "plain";
  const sound = useShelfSound(plain, reading);
  function openSkill(skill: Skill) {
    setSelected(skill);
    setReading(true);
    dialog.current?.showModal();
    sound.play("open");
  }
  return (
    <div className={`skills-page ${plain ? "skills-plain" : "skills-game"}`}>
      <header className="skills-header">
        <a href="/" className="skills-brand" aria-label="caulk.lol home">
          {!plain && <Zap size={20} aria-hidden="true" />}caulk.lol
        </a>
        <div className="skills-controls">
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
            <a href="?view=scene" aria-current={!plain ? "page" : undefined}>
              <BookOpen size={14} /> Scene
            </a>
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
        skill={selected}
        illustrated={!plain}
        dialogRef={dialog}
        onCopy={() => sound.play("copy")}
        onClose={() => {
          setReading(false);
          sound.play("close");
        }}
      />
    </div>
  );
}
