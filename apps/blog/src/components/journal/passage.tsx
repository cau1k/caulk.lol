import { Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen } from "lucide-react";
import { useJournal } from "./context";
import { Decision } from "./decision";
import type { Moment } from "./library";

type Props = {
  moment?: Moment;
  title?: string;
  advance: () => void;
  home: () => void;
};

// Each passage can be read independently, or recall an earlier decision from
// the same tab. These are dramatized excerpts, separate from the published MDX.
export function Passage({ moment, title, advance, home }: Props) {
  const { decisions } = useJournal();
  return (
    <section className="passage" data-arrival tabIndex={-1} aria-label="Story">
      {moment ? (
        <>
          <h2>{moment.id === "reply" ? "I think I used to be a lot nicer." : moment.hint}</h2>
          <Decision moment={moment} advance={advance} />
          {moment.id !== "reply" && (
            <Link
              className="read"
              aria-label="Read the essay"
              title={title}
              to="/posts/$slug"
              params={{ slug: moment.slug }}
            >
              <BookOpen size={16} aria-hidden /> Read the essay · {title}
            </Link>
          )}
        </>
      ) : (
        <>
          <h2>I want power.</h2>
          <p>
            {decisions.reply === 0
              ? "I said yes before I’d even thought about it. I used to call that being nice."
              : "I nearly talked myself out of writing that sentence. I’m getting better at catching it."}
          </p>
          <p>
            I want to decide what I’m building ten years from now and know what that means I have to
            do on Tuesday.
          </p>
          <p>I feel stronger. I’m still figuring out how much of the old me I want to keep.</p>
          <button type="button" className="read" onClick={home}>
            Return to the beginning
            <ArrowRight size={15} />
          </button>
        </>
      )}
    </section>
  );
}
