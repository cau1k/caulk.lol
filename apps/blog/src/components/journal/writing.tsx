import { Link } from "@tanstack/react-router";
import { ArrowRight, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatDate } from "@/lib/format-date";
import type { Writing } from "@/lib/writing";
import { filterWriting, illustration } from "./library";

export function WritingList({ posts, recent = false }: { posts: Writing; recent?: boolean }) {
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(!recent);
  const field = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const visible = searching ? filterWriting(posts, query) : posts.slice(0, 4);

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
      setSearching(true);
      field.current?.focus();
    }
    document.addEventListener("keydown", search);
    return () => document.removeEventListener("keydown", search);
  }, []);

  useEffect(() => {
    if (recent && searching) field.current?.focus();
  }, [recent, searching]);

  function clear() {
    setQuery("");
    if (!recent) return field.current?.focus();
    setSearching(false);
    requestAnimationFrame(() => trigger.current?.focus());
  }

  return (
    <section className="writing" aria-label="Writing">
      {searching ? (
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
          {(recent || query) && (
            <button
              type="button"
              onClick={clear}
              aria-label={recent ? "Close search" : "Clear search"}
            >
              <X size={18} />
            </button>
          )}
        </div>
      ) : (
        <div className="rubric">
          <h2>Recent posts</h2>
          <span aria-hidden="true" />
          <button
            type="button"
            aria-label="Search posts"
            title="Search posts (/)"
            ref={trigger}
            onClick={() => setSearching(true)}
          >
            <Search size={18} />
          </button>
        </div>
      )}
      <div className="leaves" aria-live="polite">
        {visible.map((post, index) => (
          <Link key={post.url} className="leaf" data-note={index} to={post.url}>
            <span aria-hidden="true" className={`engraving ${illustration(post.tags)}`} />
            <div>
              <h2>{post.title}</h2>
              <p>
                {post.date && (
                  <time dateTime={new Date(post.date).toISOString()}>{formatDate(post.date)}</time>
                )}
                <span>{post.duration}</span>
              </p>
            </div>
            <ArrowRight className="leaf-arrow" aria-hidden size={20} strokeWidth={1.3} />
          </Link>
        ))}
        {visible.length === 0 && (
          <p className="quiet">{posts.length ? "No posts found." : "Nothing published yet."}</p>
        )}
      </div>
      {recent && !searching && posts.length > visible.length && (
        <Link className="trail" to="/posts">
          All posts <ArrowRight size={16} />
        </Link>
      )}
      {!recent && (
        <Link className="trail" to="/posts/tags">
          Browse topics <ArrowRight size={16} />
        </Link>
      )}
    </section>
  );
}
