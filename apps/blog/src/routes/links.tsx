import {
  type PublicLink,
  type LinksData,
  loadLinksData,
  serializeLinks,
  linksUnavailable,
} from "@/lib/links/data";
import { isPrerenderRequest } from "@/lib/prerender";
import { linksMarkup } from "@/lib/links/list";
import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import type { Position, PreviewControls } from "@/lib/links/preview";
import { lazy, type PointerEvent, Suspense, useMemo, useRef, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { getLinksDb } from "@/lib/worker-env";

const HoverPreview = lazy(() => import("@/lib/links/preview"));

type PreviewLoadState =
  | { status: "loading" }
  | { status: "ok"; imageUrl: string | null }
  | { status: "error"; message: string };

type HoverPreviewImage = {
  id: string;
  src: string;
};

type PreviewMotion = {
  x: number;
  y: number;
  rotate: number;
  velocity: PointerVelocity;
};

type PointerSample = {
  clientX: number;
  clientY: number;
  time: number;
};

type PointerVelocity = {
  x: number;
  y: number;
};

export const Route = createFileRoute("/links")({
  loader: () => serverLoader(),
  staleTime: 60_000,
  gcTime: 5 * 60_000,
  headers: () => ({
    "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=300",
  }),
  component: LinksPage,
});

const serverLoader = createServerFn({ method: "GET" }).handler(
  async (): Promise<LinksData | null> => {
    const request = getRequest();
    if (isPrerenderRequest(request)) return null;
    return loadLinksData(getLinksDb(request));
  },
);

// A direct navigation hydrates the data embedded in its own document. Retain
// it if the router reuses that match after the reader navigates away and back.
let documentData: LinksData;
function fromDocument(): LinksData {
  if (import.meta.env.SSR) return { items: [] };
  if (documentData) return documentData;
  const json = document.getElementById("published-links-data")?.textContent;
  if (!json) throw new Error("Missing published links in document.");
  documentData = JSON.parse(json);
  return documentData;
}

function LinksPage() {
  const loaded = Route.useLoaderData();
  const data = loaded ?? fromDocument();
  const { items, error } = data;

  return (
    <>
      <main className="mx-auto w-full max-w-2xl px-4 py-16">
        <header className="mb-12">
          <h1 className="text-3xl font-bold tracking-tight">Good Links</h1>
          <p className="mt-4 text-muted-foreground">Things worth someone else's time.</p>
        </header>

        {loaded === null && import.meta.env.SSR ? (
          <>
            <template id="links-empty">
              <LinksEmptyState />
            </template>
            <template id="links-unavailable">
              <LinksEmptyState error={linksUnavailable} />
            </template>
          </>
        ) : (
          <>
            {loaded === null && (
              <script
                type="application/json"
                id="published-links-data"
                dangerouslySetInnerHTML={{ __html: serializeLinks(data) }}
              />
            )}
            {items.length ? <LinkGroups items={items} /> : <LinksEmptyState error={error} />}
          </>
        )}
      </main>
    </>
  );
}

function LinksEmptyState({ error }: { error?: string }) {
  return (
    <EmptyState
      title={error ? "Links unavailable" : "No links yet"}
      description={error ?? "Curated links will land here."}
      action={{ label: "Back to home", to: "/" }}
    />
  );
}

function LinkGroups({ items }: { items: PublicLink[] }) {
  const controls = useRef<PreviewControls>(null);
  const initialPosition = useRef<Position>({ x: 0, y: 0, rotate: 0 });
  const lastPointerSample = useRef<PointerSample | undefined>(undefined);
  const pointerVelocity = useRef<PointerVelocity>(zeroPointerVelocity());
  const isPreviewVisibleRef = useRef(false);
  const previewRequests = useRef(new Map<string, Promise<void>>());
  const [activePreviewImage, setActivePreviewImage] = useState<HoverPreviewImage>();
  const [isPreviewVisible, setIsPreviewVisible] = useState(false);
  const [previewByLinkId, setPreviewByLinkId] = useState(() => new Map<string, PreviewLoadState>());

  function requestPreview(link: PublicLink) {
    const previewState = previewByLinkId.get(link.id);
    if (previewState || previewRequests.current.has(link.id)) return;

    setPreviewByLinkId((current) => new Map(current).set(link.id, { status: "loading" }));

    const request = loadPreview(link.url)
      .then((result) => {
        setPreviewByLinkId((current) => {
          const next = new Map(current);
          if (result.status === "ok") {
            next.set(link.id, { status: "ok", imageUrl: result.imageUrl });
            return next;
          }

          next.set(link.id, { status: "error", message: result.message });
          return next;
        });
      })
      .catch((error: unknown) => {
        setPreviewByLinkId((current) =>
          new Map(current).set(link.id, {
            status: "error",
            message: errorMessage(error),
          }),
        );
      })
      .finally(() => {
        previewRequests.current.delete(link.id);
      });

    previewRequests.current.set(link.id, request);
  }

  function showPreview(image: HoverPreviewImage, event: PointerEvent<HTMLElement>) {
    if (
      event.pointerType === "touch" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;

    const shouldJump = !isPreviewVisibleRef.current;
    if (shouldJump) pointerVelocity.current = zeroPointerVelocity();

    const motion = previewMotion(
      event,
      shouldJump ? undefined : lastPointerSample.current,
      pointerVelocity.current,
    );

    pointerVelocity.current = motion.velocity;
    lastPointerSample.current = pointerSample(event);

    initialPosition.current = motion;
    controls.current?.move(motion, shouldJump);

    setActivePreviewImage((currentImage) => {
      if (currentImage?.id === image.id && currentImage.src === image.src) return currentImage;
      return image;
    });
    isPreviewVisibleRef.current = true;
    setIsPreviewVisible(true);
  }

  function hidePreview() {
    lastPointerSample.current = undefined;
    pointerVelocity.current = zeroPointerVelocity();
    controls.current?.reset();
    isPreviewVisibleRef.current = false;
    setIsPreviewVisible(false);
  }

  const rows = useMemo(() => ({ __html: linksMarkup(items) }), [items]);
  const byId = useMemo(() => new Map(items.map((link) => [link.id, link])), [items]);
  function hovered(event: PointerEvent<HTMLElement>) {
    const id =
      event.target instanceof Element
        ? event.target.closest<HTMLElement>("li[data-link-id]")?.dataset.linkId
        : undefined;
    return id === undefined ? undefined : byId.get(id);
  }

  return (
    <>
      <div
        dangerouslySetInnerHTML={rows}
        onPointerLeave={hidePreview}
        onPointerOver={(event) => {
          const link = hovered(event);
          if (!link) return hidePreview();
          requestPreview(link);
          const image = hoverPreviewImage(link, previewByLinkId.get(link.id));
          if (image) showPreview(image, event);
          else hidePreview();
        }}
        onPointerMove={(event) => {
          const link = hovered(event);
          if (!link) return;
          const image = hoverPreviewImage(link, previewByLinkId.get(link.id));
          if (image) showPreview(image, event);
        }}
      />
      {activePreviewImage ? (
        <Suspense>
          <HoverPreview
            ref={controls}
            initial={initialPosition.current}
            activePreviewImage={activePreviewImage}
            isPreviewVisible={isPreviewVisible}
          />
        </Suspense>
      ) : null}
    </>
  );
}

function hoverPreviewImage(
  link: PublicLink,
  previewState: PreviewLoadState | undefined,
): HoverPreviewImage | undefined {
  if (previewState?.status !== "ok" || !previewState.imageUrl) return undefined;
  return { id: link.id, src: previewState.imageUrl };
}

function previewMotion(
  event: PointerEvent<HTMLElement>,
  previousSample?: PointerSample,
  previousVelocity: PointerVelocity = zeroPointerVelocity(),
): PreviewMotion {
  const previewWidth = 208;
  const previewHeight = 112;
  const margin = 12;
  const offset = 18;
  const viewport = event.currentTarget.ownerDocument.documentElement;
  const maxX = viewport.clientWidth - previewWidth - margin;
  const maxY = viewport.clientHeight - previewHeight - margin;
  const dynamics = previewDynamics(pointerSample(event), previousSample, previousVelocity);
  const preferredX = event.clientX + offset + dynamics.driftX;
  const preferredY = event.clientY + offset + dynamics.driftY;
  const x = preferredX > maxX ? event.clientX - previewWidth - offset : preferredX;
  const y = preferredY > maxY ? event.clientY - previewHeight - offset : preferredY;

  return {
    x: Math.max(margin, Math.min(x, maxX)),
    y: Math.max(margin, Math.min(y, maxY)),
    rotate: dynamics.rotate,
    velocity: dynamics.velocity,
  };
}

function previewDynamics(
  sample: PointerSample,
  previousSample: PointerSample | undefined,
  previousVelocity: PointerVelocity,
) {
  if (!previousSample) {
    return { driftX: 0, driftY: 0, rotate: 0, velocity: zeroPointerVelocity() };
  }

  const elapsed = Math.max(16, sample.time - previousSample.time);
  const instantVelocityX = ((sample.clientX - previousSample.clientX) / elapsed) * 1_000;
  const instantVelocityY = ((sample.clientY - previousSample.clientY) / elapsed) * 1_000;
  const velocityX = lerp(previousVelocity.x, instantVelocityX, 0.16);
  const velocityY = lerp(previousVelocity.y, instantVelocityY, 0.16);
  const speed = Math.hypot(velocityX, velocityY);

  return {
    driftX: clamp(velocityX * 0.018, -18, 18),
    driftY: clamp(velocityY * 0.012 - speed * 0.003, -16, 14),
    rotate: clamp(velocityX * 0.003 + velocityY * 0.001, -3.5, 3.5),
    velocity: { x: velocityX, y: velocityY },
  };
}

function pointerSample(event: PointerEvent<HTMLElement>): PointerSample {
  return {
    clientX: event.clientX,
    clientY: event.clientY,
    time: event.timeStamp,
  };
}

function zeroPointerVelocity(): PointerVelocity {
  return { x: 0, y: 0 };
}

function lerp(from: number, to: number, amount: number) {
  return from + (to - from) * amount;
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
}

type PreviewLoadResult =
  | { status: "ok"; imageUrl: string | null }
  | { status: "error"; message: string };

async function loadPreview(url: string): Promise<PreviewLoadResult> {
  try {
    return { status: "ok", imageUrl: await fetchPreviewImageUrl(url) };
  } catch (error) {
    return {
      status: "error",
      message: error instanceof Error ? error.message : "Failed to load preview.",
    };
  }
}

async function fetchPreviewImageUrl(url: string): Promise<string | null> {
  const response = await fetch(`/api/link-preview-image?${new URLSearchParams({ url })}`);
  if (!response.ok) throw new Error(`Preview image API returned ${response.status}.`);

  const payload: unknown = await response.json();
  return parsePreviewImageResponse(payload).imageUrl;
}

function parsePreviewImageResponse(value: unknown): {
  imageUrl: string | null;
} {
  if (!isRecord(value)) throw new Error("Invalid preview image response.");

  if (value.imageUrl === null) return { imageUrl: null };

  const imageUrl = stringValue(value.imageUrl);
  if (!imageUrl) throw new Error("Invalid preview image response.");

  return { imageUrl };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Request failed.";
}
