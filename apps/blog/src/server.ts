import type { ServerEntry } from "@tanstack/react-start/server-entry";
import template from "virtual:links-template";
import { env } from "cloudflare:workers";
import { isPrerenderRequest } from "@/lib/prerender";
import { linksDocument } from "@/lib/links/document";
import { loadLinksData } from "@/lib/links/data";

export default {
  async fetch(request, ...options) {
    const path = new URL(request.url).pathname;
    if (
      !import.meta.env.DEV &&
      (path === "/links" || path === "/links/") &&
      (request.method === "GET" || request.method === "HEAD") &&
      !isPrerenderRequest(request)
    ) {
      if (template === null) throw new Error("Missing prerendered links document");
      const started = performance.now();
      const data = await loadLinksData(env.LINKS_DB);
      return linksDocument(request, template, data, started);
    }
    const { default: start } = await import("@tanstack/react-start/server-entry");
    return start.fetch(request, ...options);
  },
} satisfies ServerEntry;
