import { useEffect, useRef, useState } from "react";

const portrait = "(max-aspect-ratio: 9/10)";

/** Each camera has a different lens, moon position and brazier layout. Keep
 * both the poster and the film on the same projection when the phone turns. */
export function Forum({
  still,
  paused,
  consultations,
}: {
  still: boolean;
  paused: boolean;
  consultations: number;
}) {
  const film = useRef<HTMLVideoElement>(null);
  const [tall, setTall] = useState<boolean>();

  useEffect(() => {
    const media = matchMedia(portrait);
    const orient = () => setTall(media.matches);
    orient();
    media.addEventListener("change", orient);
    return () => media.removeEventListener("change", orient);
  }, []);

  useEffect(() => {
    const video = film.current;
    if (!video) return;
    const sync = () => {
      if (paused || document.hidden) return video.pause();
      // A dialog, rotation or navigation can interrupt a pending play().
      void video.play().catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        console.error("Forum playback failed", error);
      });
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      video.pause();
    };
  }, [paused, tall, still]);

  useEffect(() => {
    const video = film.current;
    if (!video || !consultations) return;
    // Advance into the lift of the head on Blender's 24 fps timeline.
    video.currentTime = 42 / 24;
  }, [consultations]);

  return (
    <>
      <picture>
        <source media={portrait} srcSet="/media/skills/portrait.webp" />
        <img src="/media/skills/archive.webp" alt="" fetchPriority="high" draggable="false" />
      </picture>
      {!still && tall !== undefined && (
        <video
          ref={film}
          src={tall ? "/media/skills/forum-tall.mp4" : "/media/skills/forum.mp4"}
          muted
          playsInline
          loop
          disablePictureInPicture
          aria-hidden="true"
        />
      )}
    </>
  );
}
