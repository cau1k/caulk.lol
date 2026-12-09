import { createFileRoute } from "@tanstack/react-router";
import { SkillsPage } from "@/components/skills";

export const Route = createFileRoute("/skills")({
  validateSearch: (search: Record<string, unknown>): { view: "scene" | "plain" } => ({
    view: search.view === "plain" ? "plain" : "scene",
  }),
  head: () => ({
    meta: [
      { title: "Jupiter’s skill oracle — caulk.lol" },
      {
        name: "description",
        content: "Browse Zero Caulk’s collection of agent skills for writing and sound design.",
      },
    ],
  }),
  component: SkillsRoute,
});

function SkillsRoute() {
  const { view } = Route.useSearch();
  return <SkillsPage view={view} />;
}
