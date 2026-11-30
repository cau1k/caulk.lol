"use client";

import { Link } from "@tanstack/react-router";
import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import "./footer/emblem.css";
import { usePageTiming } from "@/lib/use-page-timing";
import { useFooterScene } from "./footer/scene";

const siteLinks = [
  { label: "Archive", to: "/posts" },
  { label: "Links", to: "/links" },
  { label: "About", to: "/about" },
] as const;

const elsewhereLinks = [
  { label: "GitHub", href: "https://github.com/cau1k" },
  { label: "Twitter", href: "https://x.com/zerocaulk" },
  { label: "Forgejo", href: "https://git.caulk.lol" },
] as const;

const linkClassName =
  "inline-block py-2 underline-offset-4 transition-colors hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary";

const colophonClassName = "bg-background shadow-[0_0_1.5rem_0.75rem] shadow-background/70";

/** A full-width colophon. Only the decorative artwork waits for the viewport. */
export function Footer() {
  const timing = usePageTiming();
  const artworkRef = useRef<HTMLDivElement>(null);
  const [loadArtwork, setLoadArtwork] = useState(false);
  const { controlRef, status } = useFooterScene(artworkRef, loadArtwork);

  useEffect(() => {
    if (!artworkRef.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setLoadArtwork(true);
        observer.disconnect();
      },
      { rootMargin: "600px" },
    );
    observer.observe(artworkRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <footer className="relative mt-32 w-full">
      <div className="mx-auto w-full max-w-2xl px-4 pt-16 sm:pt-24">
        <div className="flex flex-col justify-between gap-12 sm:flex-row sm:gap-8">
          <nav
            aria-label="Footer"
            className="grid grid-cols-3 gap-6 font-serif text-base sm:gap-24"
          >
            <div>
              <h2 className="mb-5 text-xs font-normal font-sans uppercase tracking-wide text-muted-foreground sm:text-sm">
                Explore
              </h2>
              <ul>
                {siteLinks.map((link) => (
                  <li key={link.to}>
                    <Link to={link.to} className={linkClassName}>
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="mb-5 text-xs font-normal font-sans uppercase tracking-wide text-muted-foreground sm:text-sm">
                Elsewhere
              </h2>
              <ul>
                {elsewhereLinks.map((link) => (
                  <li key={link.href}>
                    <a href={link.href} className={linkClassName}>
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="mb-5 text-xs font-normal font-sans uppercase tracking-wide text-muted-foreground sm:text-sm">
                Colophon
              </h2>
              <ul>
                <li>
                  <Link to="/analytics" className={linkClassName}>
                    Analytics
                  </Link>
                </li>
                <li>
                  <a href="https://github.com/cau1k/caulk.lol" className={linkClassName}>
                    Source
                  </a>
                </li>
                <li>
                  <Link to="/posts/tags" className={linkClassName}>
                    Topics
                  </Link>
                </li>
              </ul>
            </div>
          </nav>
          <div className="max-w-xs">
            <Link
              to="/"
              aria-label="caulk.lol"
              className="inline-flex text-primary scale-x-[-1] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
            >
              <span
                className="footer-emblem"
                aria-hidden="true"
                data-near={loadArtwork || undefined}
              >
                <span />
              </span>
            </Link>
          </div>
        </div>
      </div>

      {/* The foreground stays solid except for the main colonnade openings.
          Foliage, stairs, and terrain hide shooting stars completely.
          The separate alpha mask supplies theme-colored ink above it. Its
          transparency is baked in to avoid WebKit's luminance-mask paint bug.
          Overlap the empty sky with the intro so the scenery peeks above the
          homepage fold. The overlap scales with the full-width 16:9 mask;
          visible ink still starts below the links at every breakpoint.
          Raise only the scenery above shooting stars (z-45). Keep the footer
          transparent and unisolated so its sky still shows the star field. */}
      <div
        id="footer-scene"
        ref={artworkRef}
        className="pointer-events-none relative z-50 -mt-[6vw] aspect-video w-full"
        style={{ visibility: loadArtwork ? "visible" : "hidden" }}
      >
        <div
          data-scene-layer="silhouette"
          className="absolute inset-0 bg-background [mask-mode:alpha] [mask-size:100%_100%] [mask-repeat:no-repeat]"
          style={{ maskImage: loadArtwork ? 'url("/media/roman.svg")' : "none" }}
        />
        <div
          data-scene-layer="ink"
          className="footer-ink absolute inset-0 bg-primary [mask-mode:alpha] [mask-size:100%_100%] [mask-repeat:no-repeat] dark:opacity-70"
          style={{ maskImage: loadArtwork ? "var(--footer-ink)" : "none" }}
        />
        {/* The sky overlaps the footer links. Start hit testing below that overlap. */}
        <button
          ref={controlRef}
          type="button"
          aria-label="Animate colonnade"
          aria-pressed={status === "playing"}
          hidden={status === "unavailable"}
          className="group pointer-events-auto absolute inset-x-0 top-[6vw] bottom-0 z-10 cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary motion-reduce:hidden"
        >
          <span className="absolute top-2 right-4 grid size-8 place-items-center rounded-full border border-foreground/30 bg-background/85 text-foreground opacity-0 group-focus-visible:opacity-100 [@media(hover:none)]:opacity-100">
            {status === "playing" ? (
              <Pause size={14} aria-hidden="true" />
            ) : (
              <Play size={14} aria-hidden="true" />
            )}
          </span>
        </button>
      </div>
      {/* Separate backings protect text contrast without hiding the scenery
          between them. Translucent theme-colored shadows soften each edge. */}
      <div className="absolute inset-x-0 bottom-8 z-50 mx-auto w-full max-w-2xl px-4">
        <a
          href="/media/colonnade.mp4"
          className={`absolute bottom-full mb-2 font-serif text-sm ${colophonClassName} ${linkClassName}`}
        >
          Watch camera loop
        </a>
        <div className="flex flex-wrap items-center justify-between gap-x-16 gap-y-6 font-serif text-sm text-foreground">
          <p className={colophonClassName}>
            caulk.lol &copy; <span suppressHydrationWarning>{new Date().getFullYear()}</span>{" "}
            &mdash; Zero Caulk
          </p>
          <p
            className={`${colophonClassName} flex gap-4 font-mono text-[0.625rem] text-muted-foreground`}
          >
            {timing.initialLoad !== null && <span>load: {timing.initialLoad}ms</span>}
            {timing.navigation !== null && <span>page: {timing.navigation}ms</span>}
          </p>
        </div>
      </div>
    </footer>
  );
}
