import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useEffect } from "react";
import { useBackgroundStarsOptional } from "@/components/background-stars-context";
import { Decision } from "@/components/journal/decision";
import { chapter } from "@/components/journal/library";
import { PostLayout, usePostTOC } from "@/components/layout/post";
import { LLMCopyButton, ViewOptions } from "@/components/page-actions";
import { clientLoader } from "@/components/post";
import { TOCProvider } from "@/components/toc";
import { WheelTOCItems } from "@/components/toc/wheel";
import { formatDateTime } from "@/lib/format-date";
import { getPostOgImageUrl } from "@/lib/og/urls";
import { calculateReadingTime, formatReadingTime } from "@/lib/reading-time";
import { posts } from "@/lib/source";
import "@/styles/post.css";

export const Route = createFileRoute("/posts/$slug")({
  loader: async ({ params }) => {
    const [data, content] = await Promise.all([
      serverLoader({ data: params.slug }),
      import("@/components/post"),
    ]);
    await content.clientLoader.preload(data.path);
    return data;
  },
  // Blog posts rarely change - aggressive caching
  staleTime: Infinity,
  gcTime: 30 * 60_000, // 30 min memory retention
  headers: () => ({
    // CDN cache 1h, serve stale up to 7d while revalidating
    "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=604800",
  }),
  head: ({ loaderData }) => {
    if (!loaderData) {
      return { meta: [] };
    }

    const ogImage = getPostOgImageUrl(loaderData.slug);
    const description = loaderData.description ?? "";

    return {
      links: loaderData.modulePreloads.map((href) => ({
        rel: "modulepreload",
        href,
      })),
      meta: [
        { title: loaderData.title },
        { name: "description", content: description },
        { property: "og:title", content: loaderData.title },
        { property: "og:description", content: description },
        { property: "og:type", content: "article" },
        { property: "og:image", content: ogImage },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:image", content: ogImage },
      ],
    };
  },
  component: Post,
});

type NeighbourLink = { url: string; title: string } | null;

const serverLoader = createServerFn({ method: "GET" })
  .inputValidator((slug: string) => slug)
  .handler(async ({ data: slug }) => {
    const page = posts.getPage([slug]);
    if (!page) throw notFound();

    // Block draft posts in production
    const isDev = import.meta.env.DEV;
    if (page.data.draft && !isDev) throw notFound();

    // Calculate reading time from processed markdown (doesn't rely on runtime FS)
    let readingTime = 1;
    try {
      const content = await page.data.getText("processed");
      readingTime = calculateReadingTime(content);
    } catch {
      // Default to 1 min if reading time can't be computed
    }

    // sort all posts by date ascending (oldest first), exclude drafts in prod
    const allPages = posts
      .getPages()
      .filter((p) => isDev || !p.data.draft)
      .sort((a, b) => {
        const dateA = a.data.date ? new Date(a.data.date).getTime() : 0;
        const dateB = b.data.date ? new Date(b.data.date).getTime() : 0;
        return dateA - dateB;
      });

    const currentIndex = allPages.findIndex((p) => p.url === page.url);
    const prevPage = currentIndex > 0 ? allPages[currentIndex - 1] : null;
    const nextPage = currentIndex < allPages.length - 1 ? allPages[currentIndex + 1] : null;

    const toLink = (p: (typeof allPages)[number] | null): NeighbourLink => {
      if (!p) return null;
      return { url: p.url, title: p.data.title };
    };

    const tags = page.data.tags ?? [];

    return {
      slug,
      path: page.path,
      title: page.data.title,
      description: page.data.description,
      date: page.data.date,
      updatedAt: page.data.updatedAt,
      author: page.data.author,
      tags,
      category: tags[0] ?? null,
      modulePreloads: await getPostModulePreloads(page.path),
      readingTime: formatReadingTime(readingTime),
      previous: toLink(prevPage),
      next: toLink(nextPage),
    };
  });

async function getPostModulePreloads(path: string) {
  if (import.meta.env.DEV) return [];

  const { default: postAssetMap } = await import("virtual:post-assets");
  const preloads = postAssetMap[path.replace(/^\.\//, "").replace(/\.mdx$/, "")];
  if (!preloads) {
    throw new Error(`Missing post asset preload entry for ${path}`);
  }
  return preloads;
}

function SidebarTOC() {
  const { toc } = usePostTOC();
  if (toc.length === 0) return null;

  return (
    <TOCProvider toc={toc}>
      <aside className="absolute top-20 bottom-0 left-full ml-8 hidden w-56 xl:block">
        <div className="sticky top-16">
          <WheelTOCItems />
        </div>
      </aside>
    </TOCProvider>
  );
}

function PostNavigation({ previous, next }: { previous: NeighbourLink; next: NeighbourLink }) {
  if (!previous && !next) return null;

  return (
    <nav className="mt-12 grid grid-cols-2 gap-4 border-t border-border pt-8">
      {previous ? (
        <Link
          to={previous.url}
          className="group flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ChevronLeftIcon className="size-4 transition-transform group-hover:-translate-x-0.5" />
          <div className="min-w-0">
            <div className="text-xs uppercase tracking-wide">Previous</div>
            <div className="truncate font-medium text-foreground">{previous.title}</div>
          </div>
        </Link>
      ) : (
        <div />
      )}
      {next ? (
        <Link
          to={next.url}
          className="group flex items-center justify-end gap-2 text-right text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <div className="min-w-0">
            <div className="text-xs uppercase tracking-wide">Next</div>
            <div className="truncate font-medium text-foreground">{next.title}</div>
          </div>
          <ChevronRightIcon className="size-4 transition-transform group-hover:translate-x-0.5" />
        </Link>
      ) : (
        <div />
      )}
    </nav>
  );
}

function Post() {
  const data = Route.useLoaderData();
  const moment = chapter(`/posts/${data.slug}`);
  const Content = clientLoader.getComponent(data.path);
  const ContentRenderer = () => Content(undefined);
  const starsCtx = useBackgroundStarsOptional();

  useEffect(() => {
    if (!starsCtx) return;
    starsCtx.setPaused(true);
    return () => {
      starsCtx.setPaused(false);
    };
  }, [starsCtx]);

  const dateTime = data.date ? formatDateTime(data.date) : "";
  const machineDateTime = data.date ? new Date(data.date).toISOString() : undefined;

  // Capitalize first letter only if tag is all lowercase, otherwise preserve original
  const category = data.category
    ? data.category === data.category.toLowerCase()
      ? data.category.charAt(0).toUpperCase() + data.category.slice(1)
      : data.category
    : null;

  return (
    <PostLayout>
      {moment && <div className="frontispiece" data-place={moment.id} aria-hidden />}
      <article
        data-story={moment?.id}
        className="relative mx-auto w-full max-w-2xl px-4 py-16 sm:py-20"
      >
        <header className="mb-12">
          {/* Metadata line: Category · Date · Read time */}
          <div className="mb-6 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
            {category && (
              <>
                <span className="font-medium text-foreground">{category}</span>
                <span className="text-muted-foreground/50" aria-hidden>
                  ·
                </span>
              </>
            )}
            {data.date && (
              <>
                <time className="tabular-nums" dateTime={machineDateTime}>
                  {dateTime}
                </time>
                <span className="text-muted-foreground/50" aria-hidden>
                  ·
                </span>
              </>
            )}
            <span>{data.readingTime}</span>
          </div>

          {/* Title */}
          <h1 className="py-2 text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
            {data.title}
          </h1>

          {moment ? (
            <Decision key={moment.id} moment={moment} />
          ) : (
            data.description && (
              <p className="mt-6 text-lg leading-relaxed text-muted-foreground sm:text-xl">
                {data.description}
              </p>
            )
          )}

          {/* Author + Actions row */}
          <div className="mt-8 mb-6 flex items-center justify-between gap-4">
            {data.author && (
              <span className="text-sm text-muted-foreground">{data.author.toLowerCase()}</span>
            )}

            <div className="ml-auto flex items-center gap-2">
              <LLMCopyButton markdownUrl={`/posts/${data.slug}.mdx`} />
              <ViewOptions
                markdownUrl={`/posts/${data.slug}.mdx`}
                githubUrl={`https://github.com/cau1k/caulk.lol/blob/main/content/posts/${data.slug}.mdx`}
              />
            </div>
          </div>
          <div className="mt-8 h-px w-full bg-border" />
        </header>
        <ContentRenderer />
        <PostNavigation previous={data.previous} next={data.next} />
        <SidebarTOC />
      </article>
    </PostLayout>
  );
}
