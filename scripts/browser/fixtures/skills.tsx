import { createRoot } from "react-dom/client";
import { SkillsPage } from "@/components/skills";
import "./tooltip.css";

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
