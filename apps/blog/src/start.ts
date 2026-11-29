import { redirect } from "@tanstack/react-router";
import { env } from "cloudflare:workers";
import { createMiddleware, createStart } from "@tanstack/react-start";
import { rewritePath } from "fumadocs-core/negotiation";
import { recordSiteMetric } from "@/lib/analytics-engine";
import { isPrerenderRequest, readPrerenderedPage } from "@/lib/prerender";

// Reuse the build's route list. Loading compiled articles here made even a
// links loader request initialize the entire MDX collection.
declare const __PRERENDER_PATHS__: string[];
const staticPages = new Set(__PRERENDER_PATHS__);

const prerenderMiddleware = createMiddleware().server(({ next, request }) => {
  const url = new URL(request.url);
  // The build runs in a separate workerd isolate, so Node's prerender env flag
  // does not reach it. The local crawler marks its requests explicitly.
  if (
    import.meta.env.DEV ||
    isPrerenderRequest(request) ||
    !["GET", "HEAD"].includes(request.method)
  )
    return next();
  const pathname = url.pathname.replace(/\/$/, "") || "/";
  // Tags are case-insensitive in the route loader. Share their canonical asset.
  const normalized = pathname.startsWith("/posts/tags/") ? pathname.toLowerCase() : pathname;
  if (!staticPages.has(normalized)) return next();
  url.pathname = normalized;
  return readPrerenderedPage(new Request(url, request), (asset) => env.ASSETS.fetch(asset));
});

const { rewrite: rewriteLLM } = rewritePath("/posts{/*path}.mdx", "/llms.mdx{/*path}");

const llmMiddleware = createMiddleware().server(({ next, request }) => {
  const url = new URL(request.url);
  const path = rewriteLLM(url.pathname);

  if (path) {
    throw redirect({ href: path });
  }

  return next();
});

const siteMetricsMiddleware = createMiddleware().server(async ({ next, request }) => {
  const startedAt = performance.now();
  const result = await next();
  recordSiteMetric(request, result.response, performance.now() - startedAt);
  return result;
});

export const startInstance = createStart(() => {
  return {
    requestMiddleware: [llmMiddleware, siteMetricsMiddleware, prerenderMiddleware],
  };
});
