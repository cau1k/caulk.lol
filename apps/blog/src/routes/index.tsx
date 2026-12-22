import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Coast } from "@/components/journal/coast";
import { useJournal } from "@/components/journal/context";
import { WritingList } from "@/components/journal/writing";
import { getWriting } from "@/lib/writing";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Zero Caulk" },
      { name: "description", content: "Zero Caulk writes about software, philosophy, and AI." },
      { property: "og:image", content: "https://caulk.lol/media/coast/bay.webp" },
    ],
    links: [
      { rel: "preload", href: "/media/coast/bay.webp", as: "image" },
      {
        rel: "preload",
        href: "/fonts/cmu-serif/cmunrm-webfont-latin-core.woff2",
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous",
      },
    ],
  }),
  loader: () => getWriting(),
  component: Home,
});

function Home() {
  const posts = Route.useLoaderData();
  const [aside, setAside] = useState(false);
  const { sound } = useJournal();

  return (
    <main className="journal-home">
      <Coast posts={posts} />
      <div className="journal-index">
        <header className="signature">
          <h1>
            <button
              type="button"
              onClick={() => {
                sound.play("turn");
                setAside(!aside);
              }}
              aria-pressed={aside}
            >
              Zero Caulk<span aria-hidden>.</span>
            </button>
          </h1>
          <p key={String(aside)}>{aside ? "Neovim btw." : "Software, philosophy, and AI."}</p>
        </header>
        <WritingList posts={posts} recent />
      </div>
    </main>
  );
}
