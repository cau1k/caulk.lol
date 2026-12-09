import { useState } from "react";
import { createRoot } from "react-dom/client";
import { SkillsPage, type SkillsView } from "@/components/skills";
import "./tooltip.css";

document.documentElement.classList.toggle(
  "dark",
  new URLSearchParams(location.search).get("theme") === "dark",
);

function Fixture() {
  const [view, setView] = useState<SkillsView>("scene");
  return <SkillsPage view={view} onViewChange={setView} />;
}

const root = document.getElementById("root");
if (!root) throw new Error("Missing test root");
createRoot(root).render(<Fixture />);
