import { Fragment, useEffect, useState } from "react";
import type { Skill } from "../catalog";

// The reading copy and the install command use the same immutable URL.
// Keep the source in memory across page turns and subsequent visits.
const editions = new Map<string, string>();

export function Manuscript({ skill }: { skill: Skill }) {
  const [text, setText] = useState(() => editions.get(skill.raw));
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (text) return;
    const controller = new AbortController();
    async function read() {
      const response = await fetch(skill.raw, {
        signal: controller.signal,
        referrerPolicy: "no-referrer",
      });
      if (!response.ok) throw new Error(`Skill returned ${response.status}`);
      const body = (await response.text())
        .replace(/\r/g, "")
        .replace(/^---\n[\s\S]*?\n---\n/, "")
        .trim();
      if (!body) throw new Error("Empty manuscript");
      if (controller.signal.aborted) return;
      editions.set(skill.raw, body);
      setText(body);
    }
    void read().catch((error: unknown) => {
      if (controller.signal.aborted) return;
      console.error("Could not read the pinned skill", error);
      setFailed(true);
    });
    return () => controller.abort();
  }, [skill.raw, text, attempt]);
  if (failed)
    return (
      <p>
        Couldn’t load the manuscript.{" "}
        <button
          type="button"
          onClick={() => {
            setFailed(false);
            setAttempt(attempt + 1);
          }}
        >
          Try again
        </button>
      </p>
    );
  if (!text) return <p className="ink-loading">Opening the manuscript…</p>;
  return (
    <div className="verses">
      {text
        .split(/(```[\s\S]*?```)|\n{2,}/)
        .filter(Boolean)
        .map((block, i) => (
          <Fragment key={i}>{typeset(block)}</Fragment>
        ))}
    </div>
  );
}

// The two reviewed manuscripts use headings, prose, lists and fenced scores.
// Emit only React text and known elements. Never inject remote HTML.
function typeset(block: string) {
  if (/^#{1,6} /.test(block)) return <h3>{block.replace(/^#+ /, "")}</h3>;
  if (block.startsWith("```"))
    return <pre>{block.replace(/^```[^\n]*\n/, "").replace(/\n```$/, "")}</pre>;
  if (/^(?:-|\d+\.) /.test(block)) {
    const Tag = block.startsWith("-") ? "ul" : "ol";
    return (
      <Tag>
        {block.split(/\n(?=- |\d+\. )/).map((line, i) => (
          <li key={i}>{inline(line.replace(/^(?:-|\d+\.) /, "").replace(/\n  - /g, "\n"))}</li>
        ))}
      </Tag>
    );
  }
  return <p>{inline(block)}</p>;
}

function inline(line: string) {
  return line
    .split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\(https:\/\/[^)]+\))/g)
    .map((piece, i) => {
      if (piece.startsWith("**")) return <strong key={i}>{piece.slice(2, -2)}</strong>;
      if (piece.startsWith("*")) return <em key={i}>{piece.slice(1, -1)}</em>;
      if (piece.startsWith("`")) return <code key={i}>{piece.slice(1, -1)}</code>;
      const link = /^\[([^\]]+)\]\((https:\/\/[^)]+)\)$/.exec(piece);
      if (link)
        return (
          <a key={i} href={link[2]} target="_blank" rel="noreferrer">
            {link[1]}
          </a>
        );
      return piece;
    });
}
