import { createFileRoute } from "@tanstack/react-router";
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
  return (
    <main className="night-home">
      <Abbey />
      <div className="night-index">
        <header className="night-signature">
          <h1>Zero Caulk</h1>
          <p>Software, philosophy, and AI.</p>
        </header>
        <WritingList posts={posts} recent />
      </div>
    </main>
  );
}
