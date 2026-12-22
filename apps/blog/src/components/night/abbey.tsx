import { useEffect, useRef } from "react";
import { useNight } from "./context";
import { Eclipse } from "./eclipse";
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
          <Eclipse />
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
