import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { SiX, SiGithub, SiForgejo, SiDiscord } from "@icons-pack/react-simple-icons";
import { useJournal } from "@/components/journal/context";
import { nextChapter } from "@/components/journal/library";

export const Route = createFileRoute("/about")({
  head: () => ({ meta: [{ title: "About — caulk" }] }),
  component: About,
});

const profiles = [
  { Icon: SiX, label: "X", href: "https://x.com/zerocaulk" },
  { Icon: SiGithub, label: "GitHub", href: "https://github.com/cau1k" },
  { Icon: SiForgejo, label: "Forgejo", href: "https://git.caulk.lol" },
  { Icon: SiDiscord, label: "Discord", href: "https://discord.com/users/1358948307489132564" },
];

function About() {
  const { decisions } = useJournal();
  const finished = !nextChapter(decisions);
  return (
    <main className="bio">
      <h1>caulk</h1>
      <p>I think I used to be a lot nicer.</p>
      <p>
        I used to write for congressmen, coalitions, and my boss. I got pretty good at making a
        sentence sound like the person who was going to sign it. When I{" "}
        <Link to="/posts/$slug" params={{ slug: "a-place-to-share-my-thoughts" }}>
          started writing for myself
        </Link>
        , I kept catching myself doing it.
      </p>
      {finished && (
        <p>
          {decisions.byline === 1 ? "I put the word back in." : "I left the word out."}{" "}
          {decisions.cache === 1
            ? "I threw out the old reads."
            : "I kept the whole mess in context."}{" "}
          {decisions.review === 1
            ? "I ran the damn thing on macOS."
            : "I let somebody else find the bug."}{" "}
          I can tell you exactly whose call each of those was.
        </p>
      )}
      <p>I want power. I’m a little surprised at how much I wanted to soften that sentence.</p>
      <p>
        I want to decide what I spend the next ten years building and have a pretty good idea what
        I’ll be doing Tuesday morning as a consequence of that decision. I’m tired of letting
        whoever emailed me last figure it out for me.
      </p>
      <p>
        I feel stronger these days. I’m still figuring out how much of the old me I want to keep.
      </p>
      <nav aria-label="Elsewhere">
        {profiles.map(({ Icon, href, label }) => (
          <a href={href} key={href}>
            <Icon size={17} aria-hidden /> {label}
            <ArrowUpRight size={17} aria-hidden />
          </a>
        ))}
      </nav>
    </main>
  );
}
