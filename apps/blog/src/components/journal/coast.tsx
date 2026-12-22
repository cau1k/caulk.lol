import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Check, ChevronRight, Menu, Terminal, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Writing } from "@/lib/writing";
import { useJournal } from "./context";
import { links, Sound } from "./index";
import { chapters } from "./library";
import { Light } from "./light";
import { Passage } from "./passage";
import { animateBay } from "./tide";
import { useTravel } from "./travel";
import "./coast.css";
import "./map.css";

// Map coordinates follow the three landmarks, including in the alternate
// portrait print. Only published stories get an entry point on the map.
const names = { byline: "The byline", cache: "The cache", review: "The maintainer" };

export function Coast({ posts }: { posts: Writing }) {
  const stops = chapters.flatMap((chapter) => {
    const post = posts.find((post) => post.url === `/posts/${chapter.slug}`);
    return post ? [{ ...chapter, title: post.title }] : [];
  });
  const { world, scene, moment, go, step, preview, setPreview } = useTravel(stops);
  const [eclipse, setEclipse] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { decisions, invoke, sound } = useJournal();
  const [menu, setMenu] = useState(false);
  const home = scene === "bay";
  const current = stops.find((stop) => stop.id === scene);
  useEffect(() => {
    if (canvas.current) return animateBay(canvas.current);
  }, []);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.key !== "/" ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        document.querySelector("dialog[open]")
      )
        return;
      e.preventDefault();
      setMenu(true);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return (
    <main
      ref={world}
      className="coast"
      data-scene={scene}
      data-eclipse={eclipse}
      data-preview={preview}
      data-answer={moment && decisions[moment.id]}
    >
      <div className="stage">
        <div className="land">
          <picture>
            <source media="(orientation: portrait)" srcSet="/media/study/vertical.webp" />
            <img
              className="plate"
              src="/media/study/world.webp"
              width={1672}
              height={941}
              fetchPriority="high"
              alt="A lighthouse, a sailboat and a firelit temple along a mountainous Roman coast."
              draggable={false}
            />
          </picture>
          <button
            className="solar"
            type="button"
            aria-label="Eclipse"
            aria-pressed={eclipse}
            inert={!home}
            onClick={() => {
              setEclipse(!eclipse);
              sound.play(eclipse ? "close" : "eclipse", 0.35);
            }}
          />
          <div className="mist" aria-hidden />
          <div className="beacon" aria-hidden />
          <div className="glow" aria-hidden />
          <picture className="swallows">
            <source
              media="(prefers-reduced-motion: reduce)"
              srcSet="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs="
            />
            <img
              alt=""
              draggable={false}
              src="/media/coast/swallows.webp"
              width={520}
              height={220}
            />
          </picture>
          <canvas aria-hidden ref={canvas} width={1536} height={1024} />
          <div className="route-map" aria-hidden={!home} inert={!home}>
            <svg aria-hidden viewBox="0 0 1000 1000" preserveAspectRatio="none">
              <path
                className="course"
                pathLength="1"
                d="M208 463 C 72 840 398 978 527 792 S 848 807 844 461"
              />
              <path
                className="course vertical"
                pathLength="1"
                d="M208 538 C 89 731 406 803 496 694 S 820 772 824 545"
              />
            </svg>
            {stops.map(({ id, title }, index) => {
              const played = decisions[id] !== undefined;
              return (
                <button
                  key={id}
                  type="button"
                  className={`station ${id}`}
                  aria-label={title}
                  data-played={played}
                  data-note={index * 2}
                  onClick={() => go(id)}
                  onPointerEnter={(e) => {
                    if (e.pointerType === "mouse") setPreview(id);
                  }}
                  onPointerLeave={() => setPreview(undefined)}
                  onFocus={() => setPreview(id)}
                  onBlur={() => setPreview(undefined)}
                >
                  <span className="pin" aria-hidden>
                    {played ? <Check size={15} /> : <i />}
                  </span>
                  <span className="place">{names[id]}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <img
        className="bough"
        alt=""
        draggable={false}
        width={800}
        height={560}
        src="/media/study/branch.webp"
      />
      <div className="veil" aria-hidden />
      <header className="rim">
        {home ? (
          <button
            className="menu-trigger"
            aria-label="Menu"
            type="button"
            onClick={() => setMenu(true)}
          >
            <Menu size={20} strokeWidth={1.5} /> Menu
          </button>
        ) : (
          <button type="button" aria-label="Back to the coast" onClick={() => go("bay")}>
            <ArrowLeft size={20} /> Coast
          </button>
        )}
        <Sound />
      </header>
      {home ? (
        <section className="title-page" data-arrival tabIndex={-1}>
          <h1>
            <button type="button" onClick={invoke} title="Open command line (:)">
              caulk
            </button>
          </h1>
          <button className="begin" aria-label="Begin" type="button" onClick={() => go("reply")}>
            <span>I think I used to be a lot nicer.</span>
            <strong>
              <i aria-hidden />
              Begin
            </strong>
          </button>
        </section>
      ) : (
        <Passage
          key={scene}
          moment={moment}
          title={current?.title}
          advance={() => step(1)}
          home={() => go("bay")}
        />
      )}
      <div className="compass">
        <button
          type="button"
          className="shell"
          aria-label="Open terminal"
          title="Command line (:)"
          onClick={invoke}
        >
          <Terminal size={19} />
        </button>
        {home && (
          <span className="drag-hint">
            <span>Scroll or drag</span>
            <span>Swipe</span> to travel
          </span>
        )}
        <div className="bearings">
          <button type="button" aria-label="Previous scene" onClick={() => step(-1)}>
            <ArrowLeft size={21} />
          </button>
          <button type="button" aria-label="Next scene" onClick={() => step(1)}>
            <ArrowRight size={21} />
          </button>
        </div>
      </div>
      {menu && <Contents close={() => setMenu(false)} home={() => go("bay")} />}
    </main>
  );
}

function Contents({ close, home }: { close: () => void; home: () => void }) {
  const node = useRef<HTMLDialogElement>(null);
  const { raiseRome } = useJournal();
  useEffect(() => {
    const menu = node.current;
    menu?.showModal();
    return () => menu?.close();
  }, []);
  return (
    <dialog className="contents-page" aria-label="Menu" ref={node} onCancel={close}>
      <button className="close-menu" type="button" onClick={close} aria-label="Close menu">
        <X />
      </button>
      <nav>
        {links.map(([name, to]) => (
          <Link
            key={to}
            to={to}
            onClick={() => {
              if (to === "/") home();
              close();
            }}
          >
            {name}
            <ChevronRight size={19} />
          </Link>
        ))}
        <button
          type="button"
          onClick={() => {
            close();
            raiseRome();
          }}
        >
          Rome
          <ChevronRight size={19} />
        </button>
      </nav>
      <div className="menu-foot">
        <Link to="/analytics">Analytics</Link>
        <a href="https://github.com/cau1k/caulk.lol">Source</a>
        <Light />
      </div>
    </dialog>
  );
}
