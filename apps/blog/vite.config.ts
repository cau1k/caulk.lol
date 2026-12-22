import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react-swc";
import alchemy from "alchemy/cloudflare/tanstack-start";
import mdx from "fumadocs-mdx/vite";
import { defineConfig } from "vite";
import { linksTemplatePlugin } from "./plugins/links.ts";
import { postAssetsPlugin, readPublishedPosts } from "./plugins/posts";
import * as source from "./source.config";

// Seed every published post/tag explicitly. Link crawling alone can omit a
// valid route when a navigation component stops linking to it.
const publishedPosts = readPublishedPosts(new URL("./content/posts/", import.meta.url));
const prerenderPaths = new Set([
  "/",
  "/about",
  "/skills",
  "/analytics",
  "/posts",
  "/posts/tags",
  ...publishedPosts.flatMap((post) => [
    `/posts/${post.slug}`,
    ...post.tags.map((tag) => `/posts/tags/${encodeURIComponent(tag.toLowerCase())}`),
  ]),
]);

const alchemyConfigPath = fileURLToPath(
  new URL("./.alchemy/local/wrangler.jsonc", import.meta.url),
);
const shouldUseAlchemy = existsSync(alchemyConfigPath);
const cloudflareWorkersShimPath = fileURLToPath(
  new URL("../../packages/env/src/cloudflare-local.ts", import.meta.url),
);
const betterAuthMinimalBarrel = fileURLToPath(
  new URL("../../packages/auth/src/better-auth-minimal-barrel.ts", import.meta.url),
);
const cloudflareWorkersAlias = shouldUseAlchemy
  ? []
  : [
      {
        find: "cloudflare:workers",
        replacement: cloudflareWorkersShimPath,
      },
    ];

const linksTemplate = linksTemplatePlugin();

export default defineConfig(({ command }) => ({
  define: {
    __PRERENDER_PATHS__: JSON.stringify([...prerenderPaths]),
  },
  server: {
    port: 3000,
    allowedHosts: ["arch.catla-justice.ts.net"],
  },
  resolve: {
    tsconfigPaths: true,
    alias: [
      {
        find: /^better-auth$/,
        replacement: betterAuthMinimalBarrel,
      },
      ...cloudflareWorkersAlias,
    ],
    dedupe: ["react", "react-dom"],
  },
  optimizeDeps: {
    exclude: ["web-haptics"],
  },
  ssr: {
    external: [],
    noExternal: ["react-tweet", /^@radix-ui\//],
    optimizeDeps: {
      noDiscovery: true,
      ignoreOutdatedRequests: true,
    },
  },
  plugins: [
    // Exclude drafts before Vite creates lazy browser chunks. Keep the glob
    // during development so publishing a new post works without a restart.
    mdx({
      ...source,
      posts: {
        ...source.posts,
        files: command === "build" ? publishedPosts.map((post) => post.file) : undefined,
      },
    }),
    postAssetsPlugin(),
    linksTemplate.plugin,
    tailwindcss(),
    ...(shouldUseAlchemy
      ? [
          alchemy({
            configPath: alchemyConfigPath,
            config: { main: fileURLToPath(new URL("./src/server.ts", import.meta.url)) },
          }),
        ]
      : []),
    tanstackStart({
      pages: [
        ...[...prerenderPaths, "/links"].map((path) => ({ path })),
        // Keep the query in the rendered router state, but store a distinct file.
        { path: "/skills?view=plain", prerender: { outputPath: "/skills/plain" } },
      ],
      prerender: {
        enabled: true,
        onSuccess: linksTemplate.capture,
        headers: { "x-caulk-prerender": "1" },
        crawlLinks: true,
        filter: (page) => !page.path.startsWith("/admin/") && !page.path.startsWith("/media/"),
      },
    }),
    react(),
  ],
}));
