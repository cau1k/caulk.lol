import { createFromSource } from "fumadocs-core/search/server";
import { posts } from "@/lib/source";

export const search = createFromSource(posts, {
  // https://docs.orama.com/docs/orama-js/supported-languages
  language: "english",
});
