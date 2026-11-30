import { documentAccess, readDocumentIndex } from "@caulk.lol/api/documents";
import { createAuth } from "@caulk.lol/auth";
import type { CloudflareEnv } from "@caulk.lol/env/bindings";
import { Hono } from "hono";

export const documentsApi = new Hono<{ Bindings: CloudflareEnv }>();

documentsApi.get("/:id", async (c) => {
  c.header("Cache-Control", "private, no-store");
  c.header("X-Content-Type-Options", "nosniff");
  c.header("Content-Security-Policy", "default-src 'none'; sandbox");
  const headers = c.req.raw.headers;
  const cookie = headers.get("cookie");
  if (!cookie) return c.body(null, 401);

  const session = await createAuth(c.env).api.getSession({ headers: new Headers({ cookie }) });
  if (!documentAccess(headers, session?.user, c.env)) return c.body(null, 403);

  const index = await readDocumentIndex(c.env.DOCUMENTS);
  const record = index.find(({ id }) => id === c.req.param("id"));
  if (!record) return c.notFound();
  const object = await c.env.DOCUMENTS.get(record.id);
  if (!object) return c.notFound();

  c.header("Content-Disposition", `attachment; filename="${record.name}"`);
  c.header("Content-Type", "application/octet-stream");
  c.header("Content-Length", String(object.size));
  return c.body(object.body);
});
