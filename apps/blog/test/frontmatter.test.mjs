import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { registerHooks } from "node:module";
import test from "node:test";
import { parse } from "yaml";
import { readPublishedPosts } from "../plugins/posts.ts";

test("only explicitly published posts seed routes and browser imports", async () => {
  const directory = new URL("../content/posts/", import.meta.url);
  const published = new Set(readPublishedPosts(directory).map((post) => post.file));
  const files = (await readdir(directory)).filter((name) => name.endsWith(".mdx"));
  await Promise.all(
    files.map(async (name) => {
      const source = await readFile(new URL(name, directory), "utf8");
      const frontmatter = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
      assert.ok(frontmatter, `${name}: missing frontmatter`);
      const { draft } = parse(frontmatter[1]);
      assert.equal(typeof draft, "boolean", `${name}: draft must be explicit`);
      assert.equal(published.has(name), !draft, name);
    }),
  );
});

test("unfiltered development collections hide drafts from listings and lookups", async (t) => {
  // Only the virtual collection needs a stand-in. Use the real Fumadocs loader.
  const collection = [
    { info: { path: "public.mdx" }, title: "Published", draft: false },
    { info: { path: "draft.mdx" }, title: "Unpublished", draft: true },
  ];
  const hooks = registerHooks({
    resolve(id, context, next) {
      if (id !== "fumadocs-mdx:collections/server") return next(id, context);
      return {
        shortCircuit: true,
        url: `data:text/javascript,export const posts = ${JSON.stringify(collection)}`,
      };
    },
  });
  t.after(() => hooks.deregister());
  const { posts } = await import("../src/lib/source.ts");
  assert.deepEqual(
    posts.getPages().map((page) => page.url),
    ["/posts/public"],
  );
  assert.equal(posts.getPage(["draft"]), undefined);
});
