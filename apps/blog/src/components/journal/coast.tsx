import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import type { Writing } from "@/lib/writing";
import { useJournal } from "./context";
import { useLight } from "./light";
import { animateBay } from "./tide";
import "./coast.css";

// All the hit areas and animations use coordinates in the print itself.
// Cropping the whole plate together keeps each control attached to its subject.
export function Coast({ posts }: { posts: Writing }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { sound } = useJournal();
  const light = useLight();
  const navigate = useNavigate();
  const [strike, setStrike] = useState<{ column: number; count: number }>();
  useEffect(() => {
    if (canvas.current) return animateBay(canvas.current);
  }, []);

  function play(column: number) {
    sound.play("bell", (column - 2) * 0.24, column);
    setStrike((prev) => ({ column, count: (prev?.count ?? 0) + 1 }));
  }

  return (
    <div className="coast">
      <img
        className="plate"
        src="/media/coast/bay.webp"
        width={1536}
        height={1024}
        fetchPriority="high"
        alt="A sailboat below a round Roman temple on the coast."
        draggable={false}
      />
      <img
        className="plate moonlight"
        src="/media/coast/moonlight.webp"
        width={1536}
        height={1024}
        fetchPriority="low"
        alt=""
        draggable={false}
      />
      <picture className="swallows">
        <source
          media="(prefers-reduced-motion: reduce)"
          srcSet="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs="
        />
        <img alt="" draggable={false} src="/media/coast/swallows.webp" width={520} height={220} />
      </picture>
      <canvas aria-hidden ref={canvas} width={1536} height={1024} />
      <button
        type="button"
        className="sun"
        aria-label="Change the time of day"
        title="Change the time of day"
        onClick={() => light()}
      />
      <button
        type="button"
        className="temple"
        aria-label="Play the temple"
        title="Play the columns"
        data-note-played={strike?.column}
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          // Keyboard activation steps through the same five notes as a touch or click.
          const position = (e.clientX - rect.left) / rect.width;
          play(
            e.detail === 0
              ? (strike?.count ?? 0) % 5
              : Math.max(0, Math.min(4, Math.floor(position * 5))),
          );
        }}
      >
        {strike && (
          <span aria-hidden key={strike.count} style={{ left: `${strike.column * 20 + 10}%` }}>
            ♪
          </span>
        )}
      </button>
      {posts.length > 0 && (
        <button
          type="button"
          className="boat"
          title="Read a random post"
          aria-label="Read a random post"
          onClick={() => {
            sound.play("open");
            void navigate({ to: posts[Math.floor(Math.random() * posts.length)].url });
          }}
        />
      )}
    </div>
  );
}
