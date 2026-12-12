import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { skills, type Skill } from "../catalog";
import type { Play } from "../mixer";
import { Book } from "./book";
import "./deck.css";

export function Shelf({
  selected,
  openSkill,
  reading,
  paused,
  still,
  play,
}: {
  selected: Skill;
  openSkill: (skill: Skill) => void;
  reading: boolean;
  paused: boolean;
  still: boolean;
  play: Play;
}) {
  const shelf = useRef<HTMLDivElement>(null);
  const launcher = useRef<HTMLButtonElement | null>(null);
  const [lent, setLent] = useState<Skill>();
  const [choice, setChoice] = useState<Skill>();
  const [edges, setEdges] = useState({ left: false, right: false });
  useEffect(() => {
    const row = shelf.current;
    if (!row) return;
    const update = () => {
      // Measure the book spines, excluding transparent page-turn overscan.
      const bounds = row.getBoundingClientRect();
      const left = row.firstElementChild!.getBoundingClientRect().left < bounds.left - 1;
      const right = row.lastElementChild!.getBoundingClientRect().right > bounds.right + 1;
      setEdges((old) => (left === old.left && right === old.right ? old : { left, right }));
    };
    const size = new ResizeObserver(update);
    size.observe(row);
    for (const book of row.children) size.observe(book);
    row.addEventListener("scroll", update);
    return () => {
      size.disconnect();
      row.removeEventListener("scroll", update);
    };
  }, []);
  useEffect(() => {
    if (reading) return;
    // Native focus restoration knows which book opened the dialog. If the
    // visitor has turned a page, return to the volume they actually closed.
    if (launcher.current === document.activeElement)
      shelf.current?.querySelector<HTMLButtonElement>("[data-current]")?.focus();
    launcher.current = null;
  }, [reading]);

  function slide(delta: number) {
    const el = shelf.current;
    if (el)
      el.scrollBy({ left: delta * el.clientWidth * 0.76, behavior: still ? "instant" : "smooth" });
  }
  function choose(skill: Skill, button: HTMLButtonElement) {
    // A native modal makes the shelf inert until it closes. React's paused
    // state can lag restored focus by a frame, so only guard an active turn.
    if (choice) return;
    button.focus({ preventScroll: true });
    launcher.current = button;
    setLent(skill);
    if (still) {
      openSkill(skill);
      return;
    }
    const rect = button.getBoundingClientRect();
    const pan = ((rect.x + rect.width / 2) / window.innerWidth) * 2 - 1;
    play(skill.binding === "lyre" ? "invoke" : "quill", pan, 1, 0.65);
    setChoice(skill);
  }
  return (
    <div className="archive-shelf">
      {edges.left && (
        <button
          type="button"
          className="shelf-west"
          aria-label="Previous books"
          onClick={() => slide(-1)}
        >
          <ChevronLeft />
        </button>
      )}
      <div className="archive-books" ref={shelf} role="group" aria-label="Skill books">
        {skills.map((skill) => (
          <Book
            key={skill.id}
            skill={skill}
            still={still}
            active={selected === skill}
            lent={reading && lent === skill}
            chosen={choice === skill}
            paused={!!choice || paused}
            play={play}
            choose={(button) => choose(skill, button)}
            arrive={() => {
              setChoice(undefined);
              openSkill(skill);
            }}
          />
        ))}
      </div>
      {edges.right && (
        <button
          type="button"
          className="shelf-east"
          aria-label="More books"
          onClick={() => slide(1)}
        >
          <ChevronRight />
        </button>
      )}
    </div>
  );
}
