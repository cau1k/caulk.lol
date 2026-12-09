/** Read a known build artifact through the Worker asset binding, retaining public URLs. */
export async function readPrerenderedPage(
  request: Request,
  fetchAsset: (request: Request) => Promise<Response>,
): Promise<Response> {
  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/$/, "");
  // The skills view is part of the document, not just a client preference.
  // Its second build artifact prevents a scene flash on shared plaintext links.
  url.pathname =
    pathname === "/skills" && url.searchParams.get("view") === "plain"
      ? "/skills/plain/index.html"
      : `${pathname}/index.html`;
  const response = await fetchAsset(new Request(url, request));
  if (response.status !== 200 && response.status !== 304) {
    throw new Error(`Missing prerendered page: ${url.pathname} (${response.status})`);
  }
  const headers = new Headers(response.headers);
  // Content deploys with the Worker. Brief browser freshness removes repeat
  // navigation round trips while keeping new publications visible promptly.
  headers.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
  return new Response(response.body, { status: response.status, headers });
}

export function isPrerenderRequest(request: Request) {
  return (
    ["localhost", "127.0.0.1"].includes(new URL(request.url).hostname) &&
    request.headers.get("x-caulk-prerender") === "1"
  );
}
