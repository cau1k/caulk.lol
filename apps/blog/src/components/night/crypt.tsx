import { useNavigate, useRouterState } from "@tanstack/react-router";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNight } from "./context";

const files = {
  posts: "/posts",
  links: "/links",
  "about.txt": "/about",
  home: "/",
} as const;

const epitaphs = [
  "Here lies the last human to review my pull request.",
  "The abyss stared back. I asked for a stack trace.",
  "I gave the agent free will. It rewrote the README.",
  "God is dead. The background job is still running.",
  "The build passed on my machine. They buried it with me.",
];

const answers = new Map([
  [
    "help",
    "ls     open <file>     whoami     fortune\neclipse     storm     rome     clear     exit",
  ],
  ["ls", Object.keys(files).join("   ")],
  [
    "whoami",
    "zero (uid=0)\nI used to ghostwrite for politicians. Now I make the ghosts write code.",
  ],
  ["git blame", "Zero Caulk, on every single line."],
  ["cat about.txt", "Zero Caulk. Software, philosophy, AI and the occasional act of necromancy."],
  ["sudo", "You're already root. Try being kind."],
  ["sudo make me a sandwich", "All we have left is the body of Christ."],
  ["rm -rf /", "Permission denied. The dead have tenure."],
  ["cache", "Cache miss. 137,000 tokens billed. Again."],
  ["nietzsche", "The man who fights monsters should probably turn off autocomplete."],
]);

/** A local fiction. Input only selects a fixed response, effect or public route. */
export function Crypt({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [lines, setLines] = useState<{ input: string; answer: string }[]>([]);
  const history = useRef<string[]>([]);
  const cursor = useRef(0);
  const fortune = useRef(0);
  const navigate = useNavigate();
  const home = useRouterState({ select: (state) => state.location.pathname === "/" });
  const { sound, darken, strike, raiseRome } = useNight();

  useEffect(() => {
    const opener = document.activeElement;
    const node = dialog.current;
    node?.showModal();
    field.current?.focus();
    return () => {
      node?.close();
      if (opener instanceof HTMLElement && opener.isConnected)
        opener.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [lines]);

  function enter(input: string) {
    const cmd = input.toLowerCase().replace(/\s+/g, " ");
    if (!cmd) return;
    sound.play("turn");
    history.current.push(input);
    cursor.current = history.current.length;
    if (cmd === "exit") return close();
    if (cmd === "clear") return setLines([]);
    if (cmd === "rome") {
      close();
      return raiseRome();
    }
    const file = cmd.replace(/^(cd|open) /, "").replace(/\/$/, "");
    if (Object.hasOwn(files, file)) {
      close();
      return void navigate({ to: files[file as keyof typeof files] });
    }
    let answer = answers.get(cmd) ?? "Nothing stirs. Type help.";
    if (cmd === "eclipse" || cmd === "storm") {
      if (home) {
        close();
        return cmd === "storm" ? strike() : darken();
      }
      answer = "You need a clear view of the abbey. Type home.";
    }
    if (cmd === "fortune") answer = epitaphs[fortune.current++ % epitaphs.length];
    setLines((prev) => [...prev.slice(-50), { input, answer }]);
  }

  return (
    <dialog
      className="crypt"
      ref={dialog}
      aria-label="The crypt"
      onCancel={close}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div>
        <header>
          zero@caulk.lol ~ /crypt
          <button type="button" aria-label="Close crypt" onClick={close}>
            <X size={18} />
          </button>
        </header>
        <div ref={log} role="log" className="transcript">
          <p>
            You have root access to the afterlife.
            <br />
            Type <strong>help</strong> to look around.
          </p>
          {lines.map(({ input, answer }, index) => (
            <p key={`${index}-${input}`}>
              <strong>† {input}</strong>
              {"\n"}
              {answer}
            </p>
          ))}
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!field.current) return;
            enter(field.current.value.trim());
            field.current.value = "";
          }}
        >
          <span aria-hidden>†</span>
          <input
            aria-label="Command"
            ref={field}
            maxLength={120}
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            autoCapitalize="none"
            onKeyDown={(event) => {
              if (event.key.length === 1) sound.play("key");
              if (!["ArrowUp", "ArrowDown"].includes(event.key)) return;
              event.preventDefault();
              cursor.current = Math.min(
                history.current.length,
                Math.max(0, cursor.current + (event.key === "ArrowUp" ? -1 : 1)),
              );
              event.currentTarget.value = history.current[cursor.current] ?? "";
            }}
          />
        </form>
      </div>
    </dialog>
  );
}
