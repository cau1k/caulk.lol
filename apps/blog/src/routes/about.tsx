import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { SiX, SiGithub, SiForgejo, SiDiscord } from "@icons-pack/react-simple-icons";

export const Route = createFileRoute("/about")({
  head: () => ({ meta: [{ title: "About — Zero Caulk" }] }),
  component: About,
});

const profiles = [
  { Icon: SiX, label: "X", user: "@zerocaulk", href: "https://x.com/zerocaulk" },
  { Icon: SiGithub, label: "GitHub", user: "cau1k", href: "https://github.com/cau1k" },
  { Icon: SiForgejo, label: "Forgejo", user: "git.caulk.lol", href: "https://git.caulk.lol" },
  {
    Icon: SiDiscord,
    label: "Discord",
    user: "caulkenstein",
    href: "https://discord.com/users/1358948307489132564",
  },
];

function About() {
  return (
    <main className="bio">
      <h1>Zero Caulk</h1>
      <p>
        I used to write for congressmen, coalitions, and my boss. I{" "}
        <Link to="/posts/$slug" params={{ slug: "a-place-to-share-my-thoughts" }}>
          started this blog
        </Link>{" "}
        to write for myself.
      </p>
      <p>
        These days I write about software, philosophy, and AI. Occasionally all three in the{" "}
        <Link to="/posts/$slug" params={{ slug: "on-neo-oss-and-nietzsche" }}>
          same post
        </Link>
        .
      </p>
      <nav aria-label="Elsewhere">
        {profiles.map(({ Icon, href, label, user }) => (
          <a href={href} key={href}>
            <Icon size={17} aria-hidden /> {label}
            <span>{user}</span>
            <ArrowUpRight size={17} aria-hidden />
          </a>
        ))}
      </nav>
    </main>
  );
}
