import { createFileRoute } from "@tanstack/react-router";
import { getLLMText } from "@/lib/get-llm-text";

export const Route = createFileRoute("/llms.mdx/$")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const slugs = params._splat?.split("/").filter((v) => v.length > 0) ?? [];
        const { posts } = await import("@/lib/source");
        const page = posts.getPage(slugs);
        // This is a raw HTTP handler. Throwing a router marker here serializes it with status 200.
        if (!page) return new Response("Not found", { status: 404 });

        return new Response(await getLLMText(page), {
          headers: {
            "Content-Type": "text/markdown",
          },
        });
      },
    },
  },
});
