import { useNavigate } from "@tanstack/react-router";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { chapters, prologue } from "./library";
import { useLight } from "./light";
import { useJournal } from "./context";

const files = {
  posts: "/posts",
  links: "/links",
  "about.txt": "/about",
  home: "/",
} as const;

const fortunes = [
  "I asked for a one-line fix. It opened a planning document.",
  "My favorite part of ghostwriting was getting my edits back from people who hadn’t read them.",
  "All roads lead to Rome. Three of mine go through Cloudflare.",
  "The cache is working. You’ve already read this one.",
];

const answers = new Map([
  [
    "help",
    "ls   e <file>   whoami   fortune   rome\ncolorscheme monoglow   set background=light\nclear   q",
  ],
  ["ls", Object.keys(files).join("   ")],
  ["whoami", "caulk (uid=0)\nI used to write for congressmen. Now I write for myself."],
  ["git blame", "Fine. It was me."],
  ["cat about.txt", "caulk. Neovim btw."],
  ["sudo", "You’re already root."],
  ["sudo make me a sandwich", "You’re already root. Make your own sandwich."],
  ["cache", "Cache miss. 137,000 tokens billed. Again."],
  ["nietzsche", "Would you ship that commit again, exactly as it is, infinitely many times?"],
]);

/** A local fiction. Input only selects a fixed response, effect or public route. */
export function Terminal({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [lines, setLines] = useState<{ input: string; answer: string }[]>([]);
  const history = useRef<string[]>([]);
  const cursor = useRef(0);
  const fortune = useRef(0);
  const navigate = useNavigate();
  const light = useLight();
  const { sound, raiseRome, decisions } = useJournal();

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
    const cmd = input.toLowerCase().replace(/^:/, "").replace(/\s+/g, " ");
    if (!cmd) return;
    sound.play("turn");
    history.current.push(input);
    cursor.current = history.current.length;
    if (["exit", "q", "q!", "wq"].includes(cmd)) return close();
    if (cmd === "clear") return setLines([]);
    if (cmd === "rome") {
      close();
      return raiseRome();
    }
    const file = cmd.replace(/^(cd|open|e) /, "").replace(/\/$/, "");
    if (Object.hasOwn(files, file)) {
      close();
      return void navigate({ to: files[file as keyof typeof files] });
    }
    let answer = answers.get(cmd) ?? "Unknown command. Try help.";
    if (cmd === "colorscheme monoglow" || cmd === "set background=dark") {
      light("dark");
      answer = "Good evening.";
    }
    if (cmd === "set background=light") {
      light("light");
      answer = "Good morning.";
    }
    if (cmd === "git log") {
      const history = [prologue, ...chapters].flatMap(({ id, choices }) => {
        const choice = decisions[id];
        return choice === undefined ? [] : [choices[choice].label];
      });
      answer = history.length ? history.join("\n") : "No commits yet.";
    }
    if (cmd === "fortune") answer = fortunes[fortune.current++ % fortunes.length];
    setLines((prev) => [...prev.slice(-50), { input, answer }]);
  }

  return (
    <dialog
      className="terminal"
      ref={dialog}
      aria-label="The terminal"
      onCancel={close}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div>
        <header>
          caulk ~
          <button type="button" aria-label="Close terminal" onClick={close}>
            <X size={18} />
          </button>
        </header>
        <div ref={log} role="log" className="transcript">
          <p>
            Neovim btw.
            <br />
            Type <strong>help</strong> to look around or <strong>git log</strong> to see your
            choices.
          </p>
          {lines.map(({ input, answer }, index) => (
            <p key={`${index}-${input}`}>
              <strong>: {input}</strong>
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
          <span aria-hidden>:</span>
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
