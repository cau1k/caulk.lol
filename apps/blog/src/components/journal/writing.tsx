import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatDate } from "@/lib/format-date";
import type { Writing } from "@/lib/writing";
import { chapter, filterWriting } from "./library";
import { useJournal } from "./context";

export function WritingList({ posts }: { posts: Writing }) {
  const { decisions, sound } = useJournal();
  const list = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const visible = filterWriting(posts, query);

  useEffect(() => {
    function search(e: KeyboardEvent) {
      if (
        e.key !== "/" ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        e.target instanceof HTMLInputElement ||
        document.querySelector("dialog[open]")
      )
        return;
      e.preventDefault();
      field.current?.focus();
    }
    document.addEventListener("keydown", search);
    return () => document.removeEventListener("keydown", search);
  }, []);

  useEffect(() => {
    function move(e: KeyboardEvent) {
      if (
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.defaultPrevented ||
        document.querySelector("dialog[open]")
      )
        return;
      if (
        e.target instanceof HTMLElement &&
        e.target.closest("input, textarea, select, [contenteditable]")
      )
        return;
      if (e.key === "Escape") {
        if (e.target instanceof HTMLElement && e.target.closest(".leaf")) e.target.blur();
        return;
      }
      if (e.key !== "j" && e.key !== "k") return;
      const rows = Array.from(list.current?.querySelectorAll("a") ?? []);
      if (!rows.length) return;
      const current = rows.findIndex((row) => row === document.activeElement);
      const index =
        e.key === "j" ? (current + 1) % rows.length : (current <= 0 ? rows.length : current) - 1;
      rows[index].focus();
      sound.play("post", -0.3, index);
    }
    window.addEventListener("keydown", move);
    return () => window.removeEventListener("keydown", move);
  }, [sound]);

  function clear() {
    setQuery("");
    field.current?.focus();
  }

  return (
    <section className="writing" aria-label="Writing">
      <div className="find-post">
        <Search size={18} aria-hidden />
        <input
          ref={field}
          value={query}
          type="text"
          placeholder="Search posts and topics…"
          aria-label="Search posts and topics"
          onChange={(e) => setQuery(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") clear();
          }}
        />
        {query && (
          <button type="button" onClick={clear} aria-label="Clear search">
            <X size={18} />
          </button>
        )}
      </div>
      <div className="leaves" ref={list} aria-live="polite">
        {visible.map((post, index) => {
          const story = chapter(post.url);
          const played = story && decisions[story.id] !== undefined;
          return (
            <Link
              key={post.url}
              className="leaf"
              data-note={index}
              to={post.url}
              data-played={played}
            >
              <span aria-hidden className="waypoint">
                {played ? <Check size={16} /> : <span />}
              </span>
              <div>
                <h2>{post.title}</h2>
                <div className="annotation">
                  <p>
                    {post.date && (
                      <time dateTime={new Date(post.date).toISOString()}>
                        {formatDate(post.date)}
                      </time>
                    )}
                    <span>{post.duration}</span>
                  </p>
                  {story && <em>{story.hint}</em>}
                </div>
              </div>
              <ArrowRight className="leaf-arrow" aria-hidden size={20} strokeWidth={1.3} />
            </Link>
          );
        })}
        {visible.length === 0 && (
          <p className="quiet">{posts.length ? "No posts found." : "Nothing published yet."}</p>
        )}
      </div>
      <Link className="trail" to="/posts/tags">
        Browse topics <ArrowRight size={16} />
      </Link>
    </section>
  );
}
