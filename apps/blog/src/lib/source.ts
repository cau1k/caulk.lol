import { posts as postsCollection } from "fumadocs-mdx:collections/server";
import { loader } from "fumadocs-core/source";
import { toFumadocsSource } from "fumadocs-mdx/runtime/server";

// Vite watches every MDX file in development. Apply the same publication
// boundary to all consumers, including direct URLs, search and LLM exports.
const published = postsCollection.filter((post) => post.draft === false);

export const posts = loader({
  source: toFumadocsSource(published, []),
  baseUrl: "/posts",
});
