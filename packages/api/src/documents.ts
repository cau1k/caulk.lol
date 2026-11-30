import type { CloudflareEnv } from "@caulk.lol/env/bindings";
import { adminUrl } from "@caulk.lol/env/urls";
import { z } from "zod";

export const documentIndex = z.array(
  z.object({
    id: z.uuid(),
    name: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9 ._()-]{0,159}$/),
  }),
);

/** Link API keys can create sessions too. Documents require the owner's cookie. */
export function documentAccess(
  headers: Headers,
  user: { email: string; role?: string | null } | undefined,
  env: Pick<CloudflareEnv, "OWNER_EMAIL" | "BETTER_AUTH_URL">,
) {
  const origin = headers.get("origin");
  return Boolean(
    headers.get("cookie") &&
      !headers.has("authorization") &&
      !headers.has("x-api-key") &&
      (!origin || origin === new URL(adminUrl(env.BETTER_AUTH_URL, "/")).origin) &&
      user?.role?.split(",").includes("admin") &&
      user.email.toLowerCase() === env.OWNER_EMAIL.trim().toLowerCase(),
  );
}

/** Upload the catalog last so only verified objects appear on the admin page. */
export async function readDocumentIndex(bucket: CloudflareEnv["DOCUMENTS"]) {
  const object = await bucket.get("index.json");
  return object ? documentIndex.parse(await object.json()) : [];
}
