import { Eraser, Repeat2, Square, Music2 } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { Play } from "../mixer";
import type { enchant, Point } from "./spells";

// Pentatonic voicings share the D pedal under the scene. A quick sweep can
// cross all eight pitches without needing a precise target or a keyboard.
const instruments = ["glass", "harp", "wisp"] as const;
const notes = [0, 3, 5, 7, 10, 12, 15, 19];
const rate = (note: number) => 2 ** (notes[note] / 12);
export function useMelody(play: Play, paused: boolean) {
  const magic = useRef<ReturnType<typeof enchant> | null>(null);
  const [voice, setVoice] = useState(0);
  const [phrase, setPhrase] = useState<number[]>([]);
  const [loop, setLoop] = useState(false);
  const [lit, setLit] = useState<number | null>(null);
  const release = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  function ring(key: number, point: Point, echo = false) {
    play(instruments[voice], point.x * 2 - 1, rate(key), echo ? 0.64 : 1);
    magic.current?.cast(point, instruments[voice], echo ? 0.65 : 1);
    setLit(key);
    clearTimeout(release.current);
    release.current = setTimeout(() => setLit(null), 260);
  }
  function note(key: number, point = position(key)) {
    ring(key, point);
    if (!loop) setPhrase((old) => [...old.slice(-7), key]);
  }

  function instrument() {
    const next = (voice + 1) % instruments.length;
    setVoice(next);
    play(instruments[next]);
    return instruments[next];
  }
  // Native pointer capture keeps a glissando alive over the gaps between keys.
  // A keyboard-generated click has no pointer event, so handle it separately.
  const activeKey = useRef(-1);
  const beat = useEffectEvent((step: number) => {
    if (document.hidden) return;
    const key = phrase[step % phrase.length];
    ring(key, position(key), true);
  });
  useEffect(() => {
    if (!loop || paused) return;
    let step = 0;
    const timer = setInterval(() => beat(step++), 375);
    return () => clearInterval(timer);
  }, [loop, paused]);
  useEffect(() => () => clearTimeout(release.current), []);
  function clear() {
    setLoop(false);
    setPhrase([]);
  }
  return {
    magic,
    note,
    clear,
    instrument,
    controls: (
      <div className="archive-instrument" role="group" aria-label="Play a melody">
        {notes.map((pitch, index) => (
          <button
            key={pitch}
            type="button"
            data-note={index}
            data-lit={lit === index || undefined}
            aria-label={`Play note ${index + 1}`}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              activeKey.current = index;
              note(index);
            }}
            onPointerMove={(event) => {
              if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
              const target = document
                .elementFromPoint(event.clientX, event.clientY)
                ?.closest<HTMLElement>("[data-note]");
              if (!target) return;
              const next = Number(target.dataset.note);
              if (activeKey.current === next) return;
              activeKey.current = next;
              note(next);
            }}
            onClick={(event) => {
              if (event.detail === 0) note(index);
            }}
          >
            <span>{index + 1}</span>
          </button>
        ))}
        <button
          className="archive-tone"
          type="button"
          aria-label={`Change instrument, currently ${instruments[voice]}`}
          title="Change instrument"
          onClick={instrument}
        >
          <Music2 size={14} />
          {instruments[voice]}
        </button>
        <button
          type="button"
          disabled={!phrase.length}
          title={loop ? "Stop loop" : "Loop the last eight notes"}
          aria-label={loop ? "Stop loop" : "Loop melody"}
          onClick={() => setLoop(!loop)}
          aria-pressed={loop}
        >
          {loop ? <Square size={14} /> : <Repeat2 size={17} />}
        </button>
        <button
          type="button"
          disabled={!phrase.length}
          title="Clear melody"
          aria-label="Clear melody"
          onClick={clear}
        >
          <Eraser size={14} />
        </button>
      </div>
    ),
  };
}

function position(key: number) {
  return { x: (key + 0.5) / 8, y: 0.34 + 0.1 * Math.cos((key * Math.PI * 2) / 7) };
}
