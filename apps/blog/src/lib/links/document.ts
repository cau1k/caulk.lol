import type templateModule from "virtual:links-template";
import { recordSiteMetric } from "@/lib/analytics-engine";
import { type LinksData, serializeLinks } from "./data";
import { linksMarkup } from "./list";

/** Fill the compile-time slots with the same public rows used by hydration. */
export function linksDocument(
  request: Request,
  template: NonNullable<typeof templateModule>,
  data: LinksData,
  started: number,
) {
  let body = null;
  if (request.method !== "HEAD") {
    const rows = data.items.length ? `<div>${linksMarkup(data.items)}</div>` : template.empty;
    const hydration = `<script type="application/json" id="published-links-data">${serializeLinks(data)}</script>`;
    body =
      template.before + hydration + (data.error ? template.unavailable : rows) + template.after;
  }
  const response = new Response(body, {
    status: data.error ? 503 : 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": data.error
        ? "no-store"
        : "public, max-age=0, s-maxage=60, stale-while-revalidate=300",
    },
  });
  recordSiteMetric(request, response, performance.now() - started);
  return response;
}
