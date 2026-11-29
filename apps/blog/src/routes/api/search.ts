import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/search")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { search } = await import("@/lib/search");
        return search.GET(request);
      },
    },
  },
});
