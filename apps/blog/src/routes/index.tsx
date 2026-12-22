import { createFileRoute } from "@tanstack/react-router";
import { Coast } from "@/components/journal/coast";
import { getWriting } from "@/lib/writing";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "caulk" },
      {
        name: "description",
        content: "Personal essays by caulk on software, power, and the cost of saying yes.",
      },
      { property: "og:image", content: "/media/study/world.webp" },
    ],
    links: [
      {
        rel: "preload",
        href: "/media/study/world.webp",
        as: "image",
        media: "(orientation: landscape)",
      },
      {
        rel: "preload",
        href: "/media/study/vertical.webp",
        as: "image",
        media: "(orientation: portrait)",
      },
      { rel: "preload", href: "/media/study/caulk.webp", as: "image" },
    ],
  }),
  loader: () => getWriting(),
  component: () => <Coast posts={Route.useLoaderData()} />,
});
