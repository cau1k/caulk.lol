import { createFileRoute, redirect } from "@tanstack/react-router";

// Keep old bookmarks, including the plaintext view, pointed at the blog.
export const Route = createFileRoute("/skills")({
  beforeLoad: () => {
    throw redirect({ to: "/", replace: true, statusCode: 301 });
  },
});
