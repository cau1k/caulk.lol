import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

test("Start prerenders query-dependent views without changing the query value", async () => {
  const blogRequire = createRequire(new URL("../package.json", import.meta.url));
  const startRequire = createRequire(blogRequire.resolve("@tanstack/react-start/package.json"));
  const packageRoot = dirname(startRequire.resolve("@tanstack/start-plugin-core/package.json"));
  const { prerender } = await import(pathToFileURL(join(packageRoot, "dist/esm/prerender.js")));
  const output = await mkdtemp(join(tmpdir(), "caulk-prerender-"));
  const requested = [];
  await prerender({
    startConfig: {
      router: {},
      pages: [{ path: "/skills?view=plain", prerender: { outputPath: "/skills/plain" } }],
      prerender: { enabled: true, autoStaticPathsDiscovery: false, crawlLinks: false },
    },
    handler: {
      getClientOutputDirectory: () => output,
      request: async (path) => {
        requested.push(path);
        const view = new URL(path, "https://caulk.lol").searchParams.get("view");
        return new Response(`<h1>${view}</h1>`, { headers: { "content-type": "text/html" } });
      },
    },
  });
  assert.deepEqual(requested, ["/skills/?view=plain"]);
  assert.equal(await readFile(join(output, "skills/plain/index.html"), "utf8"), "<h1>plain</h1>");
});
