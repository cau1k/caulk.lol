import { ArrowUpRight, CircleHelp, X, Zap } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { skills, type Skill } from "../catalog";
import type { Play } from "../mixer";
import { Forum } from "./forum";
import { Shelf } from "./shelf";
import { enchant } from "./spells";
import "./room.css";

const replies = [
  "One thought is enough to begin.",
  "Even Jupiter pauses before he speaks.",
  "There. You’ve woken the god of thunder.",
];
const shortcuts = [
  ["← →", "Browse books"],
  ["PgUp / PgDn", "Turn a page"],
  ["Enter", "Read the focused book"],
  ["M", "Toggle sound"],
  ["S", "Change the light"],
  ["Esc", "Close the reader or controls"],
];

type ArchiveProps = {
  openSkill: (skill: Skill) => void;
  selected: Skill;
  reading: boolean;
  seen: Set<string>;
  visitTemple: () => void;
  play: Play;
};

export function Archive({ openSkill, selected, reading, seen, visitTemple, play }: ArchiveProps) {
  const stage = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const sparks = useRef<ReturnType<typeof enchant> | null>(null);
  const help = useRef<HTMLDialogElement>(null);
  const [reduced, setReduced] = useState(true);
  const [light, setLight] = useState(0);
  const [talk, setTalk] = useState(0);
  const [message, setMessage] = useState("");
  const hide = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [helping, setHelping] = useState(false);
  const paused = reading || helping;
  const unlocked = seen.size === skills.length || talk >= 3;

  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => {
      clearTimeout(hide.current);
      media.removeEventListener("change", sync);
    };
  }, []);
  useEffect(() => {
    if (reduced || paused || !canvas.current) return;
    sparks.current = enchant(canvas.current);
    return () => {
      sparks.current?.dispose();
      sparks.current = null;
    };
  }, [reduced, paused]);

  function say(text: string) {
    clearTimeout(hide.current);
    setMessage(text);
    hide.current = setTimeout(() => setMessage(""), 2800);
  }
  function changeLight() {
    setLight((old) => (old + 1) % 3);
    play("glass", 0.57, 0.5, 0.68);
  }
  function showHelp() {
    help.current?.showModal();
    setHelping(true);
    play("open");
  }
  function speak() {
    play("murmur", 0, [1, 0.84, 0.72][talk % 3]);
    say(replies[talk % 3]);
    setTalk(talk + 1);
  }

  const shortcut = useEffectEvent((event: KeyboardEvent) => {
    if (paused || event.metaKey || event.altKey || event.ctrlKey || event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === "?") showHelp();
    if (key === "s") changeLight();
    if (key !== "arrowleft" && key !== "arrowright") return;
    event.preventDefault();
    const books = Array.from(stage.current!.querySelectorAll<HTMLButtonElement>(".archive-book"));
    const index = books.findIndex((book) => book === document.activeElement);
    const step = key === "arrowright" ? 1 : -1;
    const next =
      index < 0
        ? step === 1
          ? 0
          : books.length - 1
        : (index + step + books.length) % books.length;
    books[next].focus();
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => shortcut(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  function kindle(target: HTMLButtonElement, voice: "harp" | "glass") {
    const rect = target.getBoundingClientRect();
    sparks.current?.cast(
      {
        x: (rect.x + rect.width / 2) / window.innerWidth,
        y: (rect.y + rect.height / 2) / window.innerHeight,
      },
      voice,
      0.55,
    );
  }

  return (
    <section ref={stage} className="archive" aria-label="The archive" data-light={light}>
      <div className="archive-art">
        <Forum still={reduced} paused={paused} stage={stage} />
        {!reduced &&
          (["west", "east"] as const).map((side) => (
            <button
              key={side}
              type="button"
              className={`archive-sky ${side}`}
              aria-label={`Part the ${side} clouds`}
              onClick={() =>
                play("wisp", side === "west" ? -0.57 : 0.57, side === "west" ? 0.71 : 0.87, 0.47)
              }
            />
          ))}
        <button
          type="button"
          className="archive-philosopher"
          aria-label="Consult the philosopher"
          onClick={speak}
        />
        <button
          type="button"
          className="archive-moon"
          aria-label="Call shooting stars"
          onClick={(event) => {
            sparks.current?.shower();
            play(
              "comet",
              event.currentTarget.getBoundingClientRect().x < window.innerWidth / 2 ? -0.5 : 0.5,
              1,
              0.6,
            );
          }}
        />
        <button
          type="button"
          className="archive-brazier west"
          aria-label="Sound the west brazier"
          onClick={(event) => {
            kindle(event.currentTarget, "harp");
            play("harp", -0.66, 0.75, 0.67);
          }}
        />
        <button
          type="button"
          className="archive-brazier east"
          aria-label="Change the light"
          onClick={(event) => {
            kindle(event.currentTarget, "glass");
            changeLight();
          }}
        />
      </div>
      {!reduced && <canvas className="archive-sparks" ref={canvas} aria-hidden="true" />}
      <h1 className="archive-heading">
        <i aria-hidden="true" />
        The Skill Archive
        <i aria-hidden="true" />
      </h1>
      <div className="archive-message" role="status">
        {message}
      </div>
      <Shelf
        selected={selected}
        openSkill={openSkill}
        reading={reading}
        paused={paused}
        still={reduced}
        play={play}
      />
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
        <a href="https://skills.kitlangton.com" target="_blank" rel="noreferrer">
          Inspired by Kit <ArrowUpRight size={14} />
        </a>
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
          Rest the pointer on a book to leaf through it. Click or tap to read. Scroll, swipe or use
          the corners to turn pages.
        </p>
        <p>
          Try the clouds, the moon and the two fires. Read every book or ask the philosopher three
          times to find the storm temple.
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
