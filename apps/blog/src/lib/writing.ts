import { createServerFn } from "@tanstack/react-start";
import { calculateReadingTime, formatReadingTime } from "@/lib/reading-time";
import { posts } from "@/lib/source";

/** Both views read the same published MDX snapshot, including on Workers without a filesystem. */
export const getWriting = createServerFn({ method: "GET" }).handler(async () => {
  const pages = posts
    .getPages()
    .slice()
    .sort((a, b) => Number(b.data.date ?? 0) - Number(a.data.date ?? 0));
  return Promise.all(
    pages.map(async ({ data, url }) => ({
      title: data.title,
      url,
      tags: data.tags ?? [],
      date: data.date,
      description: data.description,
      duration: formatReadingTime(calculateReadingTime(await data.getText("processed"))),
    })),
  );
});

export type Writing = Awaited<ReturnType<typeof getWriting>>;
