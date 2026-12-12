import { createRoot } from "react-dom/client";
import { SkillsPage } from "@/components/skills";
import { skills } from "@/components/skills/catalog";
import "./tooltip.css";

// Only the fixture exercises a full table. The real catalog stays curated.
if (new URLSearchParams(location.search).get("collection") === "long") {
  const books = Array.from({ length: 10 }, (_, i) => ({
    ...skills[i % skills.length],
    id: `test-${i}`,
    title: `Volume ${i + 3}`,
  }));
  skills.push(...books);
}

document.documentElement.classList.toggle(
  "dark",
  matchMedia("(prefers-color-scheme: dark)").matches,
);

const root = document.getElementById("root");
if (!root) throw new Error("Missing test root");
createRoot(root).render(
  <SkillsPage
    view={new URLSearchParams(location.search).get("view") === "plain" ? "plain" : "scene"}
  />,
);
