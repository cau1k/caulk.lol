import { createFileRoute } from "@tanstack/react-router";
import { WritingList } from "@/components/journal/writing";
import { getWriting } from "@/lib/writing";

export const Route = createFileRoute("/posts/")({
  head: () => ({ meta: [{ title: "Archive — Zero Caulk" }] }),
  loader: () => getWriting(),
  staleTime: 5 * 60_000,
  gcTime: 30 * 60_000,
  headers: () => ({
    "Cache-Control": "public, max-age=0, s-maxage=300, stale-while-revalidate=3600",
  }),
  component: Archive,
});

function Archive() {
  return (
    <main className="archive-page">
      <h1>Archive</h1>
      <WritingList posts={Route.useLoaderData()} />
    </main>
  );
}
