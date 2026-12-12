import { useEffect, useRef, useState, type RefObject } from "react";
import { attention } from "./attention";

const portrait = "(max-aspect-ratio: 9/10)";

/** Keep the complete poster in place until both Cycles passes can be shown.
 * Loading the foreground and background independently must never expose a
 * partial sculpture, even on a slow connection or during device rotation. */
export function Forum({
  still,
  paused,
  stage,
}: {
  still: boolean;
  paused: boolean;
  stage: RefObject<HTMLElement | null>;
}) {
  const film = useRef<HTMLVideoElement>(null);
  const figure = useRef<HTMLCanvasElement>(null);
  const sky = useRef<HTMLCanvasElement>(null);
  const actions = useRef<ReturnType<typeof attention> | null>(null);
  const [tall, setTall] = useState<boolean>();
  const [source, setSource] = useState<string>();
  const [plates, setPlates] = useState<HTMLImageElement[]>();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const media = matchMedia(portrait);
    const orient = () => {
      setReady(false);
      setTall(media.matches);
    };
    orient();
    media.addEventListener("change", orient);
    return () => media.removeEventListener("change", orient);
  }, []);

  // The static host returns 200 for range requests. WebKit expects 206 and
  // can stall after 'playing'. A local data URL also keeps WebKit's media
  // decoder from issuing range requests against a fragmented Blob.
  useEffect(() => {
    if (still || tall === undefined) return;
    const request = new AbortController();
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setSource(reader.result);
    };
    reader.onerror = () => console.error("Could not read the forum", reader.error);
    const path = tall ? "/media/skills/forum-tall.mp4" : "/media/skills/forum.mp4";
    async function load() {
      const response = await fetch(path, { signal: request.signal });
      if (!response.ok) throw new Error(`${path} returned ${response.status}`);
      const movie = await response.blob();
      if (!request.signal.aborted) reader.readAsDataURL(movie);
    }
    void load().catch((error: unknown) => {
      if (!request.signal.aborted) console.error("Could not load the forum", error);
    });
    return () => {
      request.abort();
      reader.abort();
      setSource(undefined);
    };
  }, [still, tall]);

  useEffect(() => {
    if (still) return;
    const images = ["thinker", "cloud", "stars"].map((name) => {
      const image = new Image();
      image.src = `/media/skills/${name}.webp`;
      return image;
    });
    let active = true;
    void Promise.all(images.map((image) => image.decode()))
      .then(() => {
        if (active) setPlates(images);
      })
      .catch((error: unknown) => console.error("Could not decode the archive plates", error));
    return () => {
      active = false;
      setPlates(undefined);
      setReady(false);
    };
  }, [still]);

  useEffect(() => {
    const canvas = figure.current;
    const clouds = sky.current;
    const root = stage.current;
    if (!canvas || !clouds || !root || !plates || tall === undefined) return;
    actions.current = attention(canvas, clouds, root, plates, tall);
    return () => {
      actions.current = null;
    };
  }, [plates, stage, tall]);

  // Pausing for a book holds the pose, air and current breath together.
  useEffect(() => {
    const video = film.current;
    const scene = actions.current;
    if (!video || !scene || !source || paused) return;
    const sync = () => {
      scene.stop();
      if (document.hidden) return video.pause();
      scene.start();
      void video.play().catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        console.error("Forum playback failed", error);
      });
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      scene.stop();
      video.pause();
    };
  }, [paused, source, plates, stage, tall]);

  return (
    <>
      <picture>
        <source media={portrait} srcSet="/media/skills/portrait.webp" />
        <img src="/media/skills/archive.webp" alt="" fetchPriority="high" draggable="false" />
      </picture>
      {!still && tall !== undefined && (
        <div className="archive-film" data-ready={ready || undefined} aria-hidden="true">
          <video
            ref={film}
            src={source}
            muted
            playsInline
            loop
            disablePictureInPicture
            onPlaying={() => setReady(true)}
          />
          <canvas className="archive-clouds" ref={sky} />
          <canvas className="archive-thinker" ref={figure} />
        </div>
      )}
    </>
  );
}
