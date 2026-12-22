import { useEffect, useRef } from "react";
import { useNight } from "./context";
import { watchSky } from "./weather";
import "./abbey.css";

// The scenery, flight and hit areas share the engraving's coordinates. Keep
// them in one plane so the spires still line up in the narrow portrait crop.
export function Abbey() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { eclipse, darken, strike, storm } = useNight();
  const sky = useRef<ReturnType<typeof watchSky> | null>(null);
  useEffect(() => {
    if (!canvas.current) return;
    sky.current = watchSky(canvas.current);
    return () => sky.current?.stop();
  }, []);
  useEffect(() => {
    if (storm > 0) sky.current?.thunder();
  }, [storm]);
  return (
    <div className="landscape" data-eclipse={eclipse}>
      <div className="scene">
        <img
          className="abbey"
          src="/media/night/abbey.webp"
          fetchPriority="high"
          alt=""
          width={1586}
          height={992}
          draggable={false}
        />
        <button
          type="button"
          className="blood-moon"
          onClick={darken}
          aria-pressed={eclipse}
          aria-label="Eclipse the moon"
        >
          <span className="umbra" aria-hidden="true">
            <svg viewBox="0 0 200 200" fill="none" stroke="currentColor">
              <circle cx={100} cy={100} r={92} strokeDasharray="1 5" strokeWidth="3" />
              <circle cx={100} cy={100} r={84} strokeWidth=".4" />
              <path d="M44 100Q99 44 156 100Q99 156 44 100Z M40 98Q99 32 160 98 M50 114Q99 160 150 114" />
              <path d="M100 35V59M100 142V165M31 100H19M169 100H181M100 24l2 4-2 4-2-4Z" />
              {Array.from({ length: 19 }, (_, i) => (
                <path
                  key={i}
                  d="M100 56v-12M100 144v12"
                  transform={`rotate(${i * 9} 100 100)`}
                  strokeWidth=".55"
                />
              ))}
              <g className="iris">
                <circle cx="100" cy="100" r="22" fill="currentColor" />
                <circle
                  cx="100"
                  cy="100"
                  r="18"
                  stroke="black"
                  strokeDasharray="1 2"
                  strokeWidth="6"
                />
                <path d="M100 79Q87 100 100 121Q113 100 100 79" fill="black" />
              </g>
            </svg>
          </span>
        </button>
        <button
          type="button"
          className="belfry"
          onClick={strike}
          aria-label="Ring the abbey bell"
        />
        <picture className="colony">
          <source
            media="(prefers-reduced-motion: reduce)"
            srcSet="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs="
          />
          <img alt="" src="/media/night/bats.webp" width={640} height={400} draggable={false} />
        </picture>
        <canvas aria-hidden ref={canvas} width={1586} height={992} />
      </div>
      <p className="portent" role="status" key={eclipse ? "eclipse" : storm}>
        {eclipse ? "The moon’s seen better kings." : storm >= 3 && "The third bell tolls for thee."}
      </p>
    </div>
  );
}
