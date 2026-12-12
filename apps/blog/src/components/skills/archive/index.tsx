import { ArrowUpRight, BookOpen, ChevronsRight, CircleHelp, RotateCcw, X, Zap } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState, type PointerEvent } from "react";
import { skills, type Skill } from "../catalog";
import type { Play } from "../mixer";
import { Forum } from "./forum";
import { Tablet } from "./tablet";
import { useMelody } from "./melody";
import { enchant } from "./spells";
import "./room.css";
import "./deck.css";

const replies = [
  "One thought is enough to begin.",
  "Even Jupiter pauses before he speaks.",
  "There. You’ve woken the god of thunder.",
];
const shortcuts = [
  ["Enter", "Open the archive"],
  ["1–8", "Play the glass notes, or drag across the room"],
  ["← →", "Change cards or turn a page. You can also swipe."],
  ["B", "Switch between glass, harp and wisp"],
  ["M", "Toggle sound"],
  ["S", "Change the light"],
  ["R", "Replay the entrance"],
  ["Esc", "Skip the intro or close a page"],
];

type ArchiveProps = {
  opened: boolean;
  setOpened: (open: boolean) => void;
  openSkill: (skill: Skill) => void;
  selected: Skill;
  reading: boolean;
  seen: Set<string>;
  visitTemple: () => void;
  play: Play;
};

export function Archive({
  opened,
  setOpened,
  openSkill,
  selected,
  reading,
  seen,
  visitTemple,
  play,
}: ArchiveProps) {
  const stage = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const help = useRef<HTMLDialogElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  const gate = useRef<HTMLButtonElement>(null);
  const [reduced, setReduced] = useState(true);
  const [skipped, setSkipped] = useState(false);
  const [light, setLight] = useState(0);
  const [talk, setTalk] = useState(0);
  const [message, setMessage] = useState("");
  const [choosing, setChoosing] = useState<string>();
  const choice = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hide = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [helping, setHelping] = useState(false);
  const { magic, note, controls, clear, instrument } = useMelody(play, reading || helping);
  const launcher = useRef<HTMLButtonElement | null>(null);
  // Native dialog focus returns to the original button. If the reader paged
  // across to a different skill, return to the card they actually closed.
  useEffect(() => {
    if (reading) return;
    // A fast keyboard user may already have moved focus after Escape.
    if (launcher.current === document.activeElement) {
      stage.current
        ?.querySelector<HTMLButtonElement>(".archive-card[data-current]")
        ?.focus({ preventScroll: true });
    }
    launcher.current = null;
  }, [reading]);
  const unlocked = seen.size === skills.length || talk >= 3;

  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => {
      clearTimeout(choice.current);
      clearTimeout(hide.current);
      media.removeEventListener("change", sync);
    };
  }, []);
  useEffect(() => {
    if (reduced || reading || helping || !canvas.current) return;
    magic.current = enchant(canvas.current);
    return () => {
      magic.current?.dispose();
      magic.current = null;
    };
  }, [magic, reduced, reading, helping]);

  function say(words: string) {
    clearTimeout(hide.current);
    setMessage(words);
    hide.current = setTimeout(() => setMessage(""), 2450);
  }

  function reveal(skip = false, keyboard = false) {
    setSkipped(skip);
    setOpened(true);
    setMessage("");
    if (!skip) {
      play("awaken");
      magic.current?.cast({ x: 0.5, y: 0.53 }, "harp", 2.4);
      magic.current?.shower();
    }
    if (keyboard) requestAnimationFrame(() => first.current?.focus({ preventScroll: true }));
  }
  function replay() {
    clearTimeout(choice.current);
    setChoosing(undefined);
    clear();
    setTalk(0);
    setMessage("");
    setOpened(false);
    setSkipped(false);
    play("close");
    requestAnimationFrame(() => gate.current?.focus({ preventScroll: true }));
  }

  function choose(skill: Skill, button: HTMLButtonElement) {
    if (choosing) return;
    launcher.current = button;
    button.focus({ preventScroll: true });
    if (reduced) {
      openSkill(skill);
      return;
    }
    setChoosing(skill.id);
    const box = button.getBoundingClientRect();
    const x = (box.x + box.width / 2) / window.innerWidth;
    play(skill.id === "walzer" ? "invoke" : "quill", x * 2 - 1);
    magic.current?.cast(
      { x, y: (box.y + box.height / 2) / window.innerHeight },
      skill.id === "walzer" ? "wisp" : "glass",
      2,
    );
    choice.current = setTimeout(() => {
      setChoosing(undefined);
      openSkill(skill);
    }, 375);
  }

  function moon() {
    magic.current?.shower();
    play("comet", matchMedia("(max-aspect-ratio: 9/10)").matches ? -0.5 : 0.5);
    say("A wish for every shooting star.");
  }
  function flare(target: HTMLButtonElement, voice: "glass" | "harp" | "wisp") {
    const rect = target.getBoundingClientRect();
    magic.current?.cast(
      {
        x: (rect.x + rect.width / 2) / window.innerWidth,
        y: (rect.y + rect.height / 2) / window.innerHeight,
      },
      voice,
      1.15,
    );
  }
  function speak(target: HTMLButtonElement) {
    play("murmur", 0, [1, 0.84, 0.72][talk % 3]);
    flare(target, "harp");
    say(replies[talk % 3]);
    setTalk(talk + 1);
  }

  function changeLight() {
    setLight((light + 1) % 3);
    play("glass", 0, 0.5);
    say(["Moonlight", "Firelight", "Starlight"][(light + 1) % 3]);
  }
  function showHelp() {
    help.current?.showModal();
    setHelping(true);
    play("open");
  }

  const shortcut = useEffectEvent((event: KeyboardEvent) => {
    if (
      reading ||
      helping ||
      event.metaKey ||
      event.altKey ||
      event.ctrlKey ||
      event.repeat ||
      choosing
    )
      return;
    const key = event.key.toLowerCase();
    if (key === "?") showHelp();
    if (key === "b") instrument();
    if (key === "s") changeLight();
    if (key === "r") replay();
    if (key === "escape" && !opened) reveal(true, true);
    if (
      key === "enter" &&
      !opened &&
      !(event.target instanceof Element && event.target.closest("button,a"))
    )
      reveal(false, true);
    if (/^[1-8]$/.test(key)) note(Number(key) - 1);
    if (opened && (key === "arrowleft" || key === "arrowright")) {
      const cards = stage.current?.querySelectorAll<HTMLButtonElement>(".archive-card");
      if (!cards) return;
      const index = Array.from(cards).findIndex((card) => card === document.activeElement);
      cards[index === 0 ? 1 : 0]?.focus({ preventScroll: true });
    }
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => shortcut(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  const dragKey = useRef(-1);
  function point(event: PointerEvent<HTMLElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (event.clientX - rect.x) / rect.width));
    const y = (event.clientY - rect.y) / rect.height;
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const key = Math.min(7, Math.floor(x * 8));
    if (dragKey.current === key) return;
    dragKey.current = key;
    note(key, { x, y });
  }

  return (
    <section
      ref={stage}
      className="archive"
      aria-label="The archive"
      data-open={opened || undefined}
      data-light={light}
      data-skip={skipped || undefined}
      data-choice={choosing}
      data-page={reading ? selected.id : undefined}
      onPointerMove={point}
      onPointerDown={(event) => {
        if (
          event.button !== 0 ||
          (event.target instanceof Element && event.target.closest("a, button,dialog"))
        )
          return;
        event.currentTarget.setPointerCapture(event.pointerId);
        dragKey.current = -1;
        point(event);
      }}
    >
      <div className="archive-art">
        <Forum still={reduced} paused={reading || helping} consultations={talk} />
        <button
          type="button"
          aria-label="Consult the philosopher"
          className="archive-philosopher"
          onClick={(event) => speak(event.currentTarget)}
        />
        <button
          type="button"
          aria-label="Call shooting stars"
          className="archive-moon"
          onClick={moon}
        />
        <button
          type="button"
          aria-label="Change instrument at the west brazier"
          className="archive-brazier west"
          onClick={(event) => {
            const voice = instrument();
            flare(event.currentTarget, voice);
            say({ glass: "Glass", harp: "Harp", wisp: "Wisp" }[voice]);
          }}
        />
        <button
          type="button"
          aria-label="Change the light"
          className="archive-brazier east"
          onClick={(event) => {
            flare(event.currentTarget, "harp");
            changeLight();
          }}
        />
      </div>
      {!reduced && <canvas ref={canvas} aria-hidden="true" />}
      <div className="archive-message" role="status">
        {message}
      </div>
      {opened && (
        <div className="archive-deck" aria-label="Agent skills">
          {skills.map((skill, index) => (
            <button
              type="button"
              ref={index === 0 ? first : undefined}
              key={skill.id}
              className="archive-card"
              aria-label={`Open ${skill.title}`}
              data-current={selected === skill || undefined}
              data-seen={seen.has(skill.id) || undefined}
              data-selected={choosing === skill.id || undefined}
              onPointerEnter={(e) => {
                if (e.pointerType === "mouse" && !choosing && !reading)
                  play("glass", index ? 0.55 : -0.55, index ? 1.5 : 1, 0.46);
              }}
              onClick={(event) => choose(skill, event.currentTarget)}
            >
              <Tablet
                skill={skill}
                index={index}
                selected={choosing === skill.id}
                seen={seen.has(skill.id)}
                instant={reduced || (skipped && !choosing) || reading}
              />
            </button>
          ))}
        </div>
      )}
      <div className="archive-heading" key={String(opened)}>
        <h1>
          <i aria-hidden="true" />
          {opened ? "Choose your skill" : "The Skill Archive"}
          <i aria-hidden="true" />
        </h1>
        {!opened ? (
          <button
            type="button"
            className="archive-enter"
            ref={gate}
            onClick={(e) => reveal(false, e.detail === 0)}
          >
            <span>
              <BookOpen size={20} strokeWidth={1.6} aria-hidden="true" /> Enter archive
            </span>
          </button>
        ) : (
          controls
        )}
      </div>
      <footer className="archive-footer">
        <button type="button" onClick={showHelp}>
          <CircleHelp size={16} /> Controls
        </button>
        {unlocked && (
          <button
            type="button"
            className="archive-secret"
            aria-label="Enter storm temple"
            onClick={visitTemple}
          >
            <Zap size={14} /> Storm temple
          </button>
        )}
        {opened ? (
          <button type="button" onClick={replay}>
            <RotateCcw size={15} /> Replay
          </button>
        ) : (
          <button type="button" onClick={(e) => reveal(true, e.detail === 0)}>
            Skip intro <ChevronsRight size={16} />
          </button>
        )}
      </footer>
      <dialog
        ref={help}
        className="archive-help"
        aria-labelledby="archive-help-title"
        onClose={() => setHelping(false)}
      >
        <header>
          <h2 id="archive-help-title">Controls</h2>
          <button type="button" aria-label="Close controls" onClick={() => help.current?.close()}>
            <X size={20} />
          </button>
        </header>
        <dl>
          {shortcuts.map(([keys, desc]) => (
            <div key={keys}>
              <dt>{keys}</dt>
              <dd>{desc}</dd>
            </div>
          ))}
        </dl>
        <p>
          Tap the moon for shooting stars. The left flame changes the instrument, the right changes
          the light. Read both tablets or consult the philosopher three times to find the storm
          temple.
        </p>
        <p>
          Use the repeat button to loop your last eight notes. Play over the loop, or stop it to
          change the tune.
        </p>
        <button
          type="button"
          onClick={() => {
            help.current?.close();
            changeLight();
          }}
        >
          Change light
        </button>
        <a href="https://skills.kitlangton.com" target="_blank" rel="noreferrer">
          Inspired by Kit <ArrowUpRight size={13} />
        </a>
        <div className="archive-credit">
          <a href="https://zenodo.org/records/10328263" target="_blank" rel="noreferrer">
            Rodin’s <em>The Thinker</em>, scanned by Rigsters
          </a>
          {" · "}
          <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
            CC BY 4.0
          </a>
          <br />
          Reposed, draped and animated in Blender.
        </div>
      </dialog>
    </section>
  );
}
