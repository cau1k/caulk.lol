import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useNight } from "@/components/night/context";
import { Abbey } from "@/components/night/abbey";
import { WritingList } from "@/components/night/writing";
import { getWriting } from "@/lib/writing";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Zero Caulk" },
      { name: "description", content: "Zero Caulk writes about software, philosophy, and AI." },
      { property: "og:image", content: "https://caulk.lol/media/night/abbey.webp" },
    ],
    links: [
      { rel: "preload", href: "/media/night/abbey.webp", as: "image" },
      {
        rel: "preload",
        href: "/fonts/pirata/pirata.woff2",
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
  const [undead, setUndead] = useState(false);
  const { strike, sound } = useNight();

  function transform() {
    if (undead) sound.play("close");
    else strike();
    setUndead(!undead);
  }

  return (
    <main className="night-home">
      <Abbey />
      <div className="night-index">
        <header className="night-signature">
          <h1>
            <button type="button" onClick={transform} aria-pressed={undead}>
              <span key={String(undead)}>{undead ? "Caulkenstein" : "Zero Caulk"}</span>
            </button>
          </h1>
          <p>{undead ? "I gave the dead root access." : "Software, philosophy, and AI."}</p>
        </header>
        <WritingList posts={posts} recent />
      </div>
    </main>
  );
}
