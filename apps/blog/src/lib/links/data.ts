import type { GoodLink } from "@caulk.lol/api/links";
import { requireBinding, type CloudflareEnv } from "@caulk.lol/env/bindings";

export const linksUnavailable = "Failed to load links.";

export type PublicLink = Pick<GoodLink, "id" | "url" | "title" | "reason" | "createdAt">;
export type LinksData = { items: PublicLink[]; error?: string };

export async function readPublishedLinks(db: CloudflareEnv["LINKS_DB"]) {
  const { results } = await db
    .withSession("first-unconstrained")
    .prepare(
      "SELECT id, url, title, reason, created_at AS createdAt FROM good_links WHERE status = 'published' ORDER BY created_at DESC",
    )
    .all<PublicLink>();
  return results;
}

export async function loadLinksData(db: CloudflareEnv["LINKS_DB"] | undefined): Promise<LinksData> {
  try {
    return { items: await readPublishedLinks(requireBinding(db, "LINKS_DB")) };
  } catch (error) {
    console.error("Loading public links failed", error);
    return { items: [], error: linksUnavailable };
  }
}

/** Inert script data still follows HTML's </script> parsing rules. */
export function serializeLinks(data: LinksData) {
  return JSON.stringify(data).replaceAll("<", "\\u003c");
}
