import { Link } from "@tanstack/react-router";
import { lazy, type ReactNode, Suspense, useEffect, useEffectEvent, useState } from "react";
import { Footer } from "@/components/footer";
import { JournalContext, useJournal } from "./context";
import { useDecisions } from "./decision";
import { useSound } from "./sound";
import { Light } from "./light";
import { Terminal } from "./terminal";

const Rome = lazy(() => import("../footer/rome").then(({ Footer }) => ({ default: Footer })));

// Wait for the lazy scene to mount and the terminal to give focus back before scrolling.
function revealScene(button: HTMLButtonElement | null) {
  if (!button) return;
  requestAnimationFrame(() => {
    if (!button.isConnected) return;
    button.focus({ preventScroll: true });
    button.closest(".colophon")?.scrollIntoView({
      block: "end",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  });
}

export const links = [
  ["Home", "/"],
  ["Archive", "/posts"],
  ["Links", "/links"],
  ["About", "/about"],
] as const;

export function Journal({ pathname, children }: { pathname: string; children: ReactNode }) {
  const home = pathname === "/";
  const sound = useSound(!home);
  const story = useDecisions();
  const [terminal, setTerminal] = useState(false);
  const [rome, setRome] = useState(false);

  function invoke() {
    setTerminal(true);
    sound.play("open");
  }

  function raiseRome() {
    setRome(!rome);
    sound.play(rome ? "close" : "open");
    if (!rome) return;
    requestAnimationFrame(() => {
      if (!home) return revealScene(document.querySelector(".visit"));
      const button = document.querySelector<HTMLButtonElement>(".rim button");
      button?.focus({ preventScroll: true });
      button?.closest(".coast")?.scrollIntoView({ block: "start" });
    });
  }

  const onKey = useEffectEvent((key: string, sequence: string, opensTerminal: boolean) => {
    if (opensTerminal) invoke();
    if (key === "m" && !sequence.endsWith("rom")) sound.toggle();
    if (sequence.endsWith("rome")) raiseRome();
  });

  useEffect(() => {
    let sequence = "";
    function type(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLElement &&
        (e.target.isContentEditable || e.target.closest("input, textarea, select, [role=textbox]"))
      )
        return;
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]"))
        return;
      const key = e.key.toLowerCase();
      sequence = (sequence + key).slice(-5);
      // Opening a modal and focusing its field in this event would also type
      // the shortcut into the command prompt.
      const opensTerminal = key === "`" || key === ":" || sequence.endsWith("caulk");
      if (opensTerminal) e.preventDefault();
      onKey(key, sequence, opensTerminal);
      // A complete shortcut never supplies a prefix for the next one.
      if (opensTerminal || sequence.endsWith("rome")) sequence = "";
    }
    document.addEventListener("keydown", type);
    return () => document.removeEventListener("keydown", type);
  }, []);

  useEffect(() => {
    setTerminal(false);
    setRome(false);
  }, [pathname]);

  return (
    <JournalContext value={{ sound, invoke, raiseRome, ...story }}>
      <div
        id="top"
        className="journal"
        data-rome={rome}
        data-page={home ? "home" : "inside"}
        onPointerOver={(event) => {
          if (event.pointerType !== "mouse" || !(event.target instanceof Element)) return;
          const target = event.target.closest("a,button");
          if (
            !target ||
            (event.relatedTarget instanceof Node && target.contains(event.relatedTarget))
          )
            return;
          const note = target.getAttribute("data-note");
          sound.play(
            note ? "post" : "link",
            (event.clientX / window.innerWidth) * 2 - 1,
            note ? Number(note) : undefined,
          );
        }}
        onClickCapture={(event) => {
          if (event.target instanceof Element && event.target.closest("a")) sound.play("open");
        }}
      >
        {!home && <Masthead pathname={pathname} />}
        {children}
        <div className="colophon">
          {rome ? (
            <Suspense>
              <Rome />
              <button type="button" className="return" ref={revealScene} onClick={raiseRome}>
                Return to the bay
              </button>
            </Suspense>
          ) : (
            !home && <Footer />
          )}
        </div>
        {terminal && (
          <Terminal
            close={() => {
              setTerminal(false);
              sound.play("close");
            }}
          />
        )}
      </div>
    </JournalContext>
  );
}

function Masthead({ pathname }: { pathname: string }) {
  const { invoke } = useJournal();
  return (
    <header className="masthead">
      <button
        className="crest"
        aria-label="Open command line"
        aria-keyshortcuts="`"
        title="Command line (:)"
        type="button"
        onClick={invoke}
      >
        <span aria-hidden className="engraving" />
        <span aria-hidden>c</span>
      </button>
      <nav aria-label="Main">
        {links.map(([name, to]) => (
          <Link
            to={to}
            key={to}
            data-current={to === pathname || (to === "/posts" && pathname.startsWith("/posts/"))}
          >
            {name}
          </Link>
        ))}
      </nav>
      <Sound />
      <Light />
    </header>
  );
}

export function Sound() {
  const { sound } = useJournal();
  return (
    <>
      <button
        type="button"
        className="sound"
        aria-label="Sound"
        aria-keyshortcuts="M"
        aria-pressed={sound.enabled}
        title="Toggle sound (M)"
        onClick={sound.toggle}
      >
        <svg
          aria-hidden
          viewBox="0 0 36 24"
          width="36"
          height="24"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        >
          {[3, 9, 5, 16, 22, 12, 6, 11, 4].map((height, i) => (
            <path
              key={height}
              d={`M${i * 4 + 2} ${12 - height / 2}v${height}`}
              style={{ animationDelay: `-${i * 137}ms` }}
            />
          ))}
        </svg>
        <span>Sound {sound.enabled ? "on" : "off"}</span>
      </button>

      {sound.error && <span role="alert">Sound unavailable</span>}
    </>
  );
}
