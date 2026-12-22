import { SiGithub, SiX } from "@icons-pack/react-simple-icons";
import { Link } from "@tanstack/react-router";
import { ArrowUp, SunMedium, Terminal } from "lucide-react";
import { useJournal } from "./journal/context";

export function Footer() {
  const { invoke, raiseRome } = useJournal();
  return (
    <footer className="imprint">
      <button
        className="visit"
        type="button"
        aria-label="Visit Rome"
        title="All roads lead to Rome"
        onClick={raiseRome}
      >
        <SunMedium aria-hidden size={22} strokeWidth={1.5} /> Festina lente
      </button>
      <nav aria-label="Footer">
        <Link to="/posts/tags">Topics</Link>
        <Link to="/analytics">Analytics</Link>
        <a href="https://github.com/cau1k/caulk.lol">Source</a>
      </nav>
      <div>
        <a aria-label="GitHub" href="https://github.com/cau1k">
          <SiGithub size={17} />
        </a>
        <a aria-label="X" href="https://x.com/zerocaulk">
          <SiX size={15} />
        </a>
        <button type="button" onClick={invoke} aria-label="Open terminal" title="Command line (:)">
          <Terminal size={18} />
        </button>
        <a href="#top" aria-label="Back to top">
          <ArrowUp size={18} />
        </a>
      </div>
    </footer>
  );
}
