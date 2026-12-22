import { SiGithub, SiX } from "@icons-pack/react-simple-icons";
import { Link } from "@tanstack/react-router";
import { ArrowUp, Terminal } from "lucide-react";
import { useState } from "react";
import { useNight } from "./night/context";

const epitaphs = [
  ["caesar", "Caesar knocked. I was reading."],
  ["plausus", "Need applause? They own you."],
  ["rex", "Watch who the king waits for."],
  ["solium", "A throne? I’m already sitting."],
  ["corona", "He got the crown. I got Rome."],
] as const;

export function Footer() {
  const { sound, invoke, raiseRome } = useNight();
  const [visits, setVisits] = useState(0);
  const line = epitaphs[visits - 1];

  function knock() {
    if (visits === epitaphs.length) return raiseRome();
    sound.play("bell", 0.1, visits);
    sound.speak(epitaphs[visits][0]);
    setVisits(visits + 1);
  }

  return (
    <footer className="churchyard">
      <div className="yard">
        <img
          loading="lazy"
          draggable={false}
          alt=""
          width={2172}
          height={724}
          src="/media/night/churchyard.webp"
        />
        <button type="button" className="keeper" aria-label="Speak to the keeper" onClick={knock} />
        <p role="status" className="whisper" key={visits}>
          {line?.[1]}
        </p>
      </div>
      <div className="imprint">
        <span>© {new Date().getUTCFullYear()} Zero Caulk</span>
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
          <button type="button" onClick={invoke} aria-label="Open terminal">
            <Terminal size={18} />
          </button>
          <a href="#top" aria-label="Back to top">
            <ArrowUp size={18} />
          </a>
        </div>
      </div>
    </footer>
  );
}
