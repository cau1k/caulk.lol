import { Link } from "@tanstack/react-router";
import { lazy, type ReactNode, Suspense, useEffect, useEffectEvent, useState } from "react";
import { Footer } from "@/components/footer";
import { NightContext, useNight } from "./context";
import { useSound } from "./sound";
import { Crypt } from "./crypt";

const Rome = lazy(() => import("../footer/rome").then(({ Footer }) => ({ default: Footer })));

// Wait for the lazy scene to mount and the crypt to give focus back before scrolling.
function revealScene(button: HTMLButtonElement | null) {
  if (!button) return;
  requestAnimationFrame(() => {
    if (!button.isConnected) return;
    button.focus({ preventScroll: true });
    button.closest(".burial")?.scrollIntoView({
      block: "end",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  });
}

const links = [
  ["Home", "/"],
  ["Archive", "/posts"],
  ["Links", "/links"],
  ["About", "/about"],
] as const;

export function Night({ pathname, children }: { pathname: string; children: ReactNode }) {
  const home = pathname === "/";
  const sound = useSound(!home);
  const [crypt, setCrypt] = useState(false);
  const [eclipse, setEclipse] = useState(false);
  const [storm, setStorm] = useState(0);
  const [rome, setRome] = useState(false);

  function invoke() {
    setCrypt(true);
    sound.play("open");
  }

  function darken() {
    setEclipse(!eclipse);
    sound.play(eclipse ? "close" : "eclipse", 0.4);
    if (!eclipse) sound.speak("luna");
  }

  function strike() {
    setStorm((n) => n + 1);
    sound.play("bell", 0.52, storm % 3);
    sound.play("thunder", 0.38);
  }

  function raiseRome() {
    setRome(!rome);
    sound.speak(rome ? "solium" : "corona");
    if (rome) requestAnimationFrame(() => revealScene(document.querySelector(".keeper")));
  }

  const onKey = useEffectEvent((key: string, sequence: string) => {
    if (key === "`" || sequence.endsWith("zero")) invoke();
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
      sequence = (sequence + key).slice(-4);
      // Opening a modal and focusing its field in this event would also type
      // the shortcut into the command prompt.
      const opensCrypt = key === "`" || sequence.endsWith("zero");
      if (opensCrypt) e.preventDefault();
      onKey(key, sequence);
      // Consume each completed shortcut. Otherwise "zero" leaves "ro" before the next M.
      if (opensCrypt || sequence.endsWith("rome")) sequence = "";
    }
    window.addEventListener("keydown", type);
    return () => window.removeEventListener("keydown", type);
  }, []);

  useEffect(() => {
    setCrypt(false);
    setEclipse(false);
    setStorm(0);
  }, [pathname]);

  return (
    <NightContext value={{ sound, invoke, eclipse, darken, storm, strike, raiseRome }}>
      <div
        id="top"
        className="night dark"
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
            Number(note),
          );
        }}
        onClickCapture={(event) => {
          if (event.target instanceof Element && event.target.closest("a")) sound.play("open");
        }}
      >
        <Masthead pathname={pathname} />
        {children}
        <div className="burial">
          {rome ? (
            <Suspense>
              <Rome />
              <button type="button" className="return" ref={revealScene} onClick={raiseRome}>
                Return to the churchyard
              </button>
            </Suspense>
          ) : (
            <Footer />
          )}
        </div>
        {crypt && (
          <Crypt
            close={() => {
              setCrypt(false);
              sound.play("close");
            }}
          />
        )}
      </div>
    </NightContext>
  );
}

function Masthead({ pathname }: { pathname: string }) {
  const { invoke, sound } = useNight();
  return (
    <header className="masthead">
      <button
        className="crest"
        aria-label="Open the crypt"
        aria-keyshortcuts="`"
        title="The crypt (`)"
        type="button"
        onClick={invoke}
      >
        <span aria-hidden className="engraving" />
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
    </header>
  );
}
