import { Link } from "@tanstack/react-router";
import { ArrowRight, CornerDownRight, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useJournal } from "./context";
import { chapters, echo, type Decisions, type Moment, nextChapter, prologue } from "./library";
import "./decision.css";

// Keep a playthrough in this tab. Read each known decision individually so
// changing the set of stories can't revive old or unrecognized choices.
export function useDecisions() {
  const [decisions, setDecisions] = useState<Decisions>({});
  useEffect(() => {
    const saved: Decisions = {};
    for (const { id } of [prologue, ...chapters]) {
      const value = sessionStorage.getItem(`caulk:choice:${id}`);
      if (value === "0" || value === "1") saved[id] = value === "0" ? 0 : 1;
    }
    setDecisions(saved);
  }, []);
  function choose(id: Moment["id"], branch?: 0 | 1) {
    if (branch === undefined) sessionStorage.removeItem(`caulk:choice:${id}`);
    else sessionStorage.setItem(`caulk:choice:${id}`, String(branch));
    setDecisions((current) => ({ ...current, [id]: branch }));
  }
  return { decisions, choose };
}

export function Decision({ moment, advance }: { moment: Moment; advance?: () => void }) {
  const { sound, decisions, choose } = useJournal();
  const selected = decisions[moment.id];
  const response = selected === undefined ? null : moment.choices[selected];
  const next = nextChapter(decisions);
  const reminder = advance && echo(moment.id, decisions);
  const region = useRef<HTMLDivElement>(null);

  function play(index?: 0 | 1) {
    sound.play(
      index === undefined ? "close" : "bell",
      index === 0 ? -0.35 : 0.35,
      index === 0 ? 0 : 4,
    );
    choose(moment.id, index);
    requestAnimationFrame(() =>
      region.current?.querySelector<HTMLElement>("button, a")?.focus({ preventScroll: true }),
    );
  }

  return (
    <div className="decision" ref={region} data-chapter={moment.id}>
      {response ? (
        <div key="result" className="answer">
          <div role="status" aria-label="Outcome">
            <span className="seal">{response.mark}</span>
            <p>{response.result}</p>
          </div>
          <div className="aftermath">
            {advance ? (
              <button className="continue" type="button" onClick={advance}>
                Continue
                <ArrowRight size={16} />
              </button>
            ) : next ? (
              <Link to="/posts/$slug" params={{ slug: next.slug }}>
                {next.hint}
                <ArrowRight size={16} />
              </Link>
            ) : (
              <Link to="/about">
                What changed?
                <ArrowRight size={16} />
              </Link>
            )}
            <button type="button" onClick={() => play()}>
              <RotateCcw size={14} />
              Try again
            </button>
          </div>
        </div>
      ) : (
        <div key="prompt">
          <p>
            {reminder && <>{reminder} </>}
            {moment.line}
          </p>
          <div className="choices">
            {moment.choices.map((choice, i) => (
              <button key={choice.label} type="button" onClick={() => play(i === 0 ? 0 : 1)}>
                <CornerDownRight aria-hidden size={17} />
                {choice.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
