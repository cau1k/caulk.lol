import { html } from "hono/html";
import { formatDate } from "../format-date.ts";
import type { PublicLink } from "./data";

type LinkDayGroup = {
  dateLabel: string;
  start: number;
  items: PublicLink[];
};

/** The Worker and the hydrated route share one escaped HTML representation.
 * Every substitution goes through Hono's html tag, including attributes. */
export function linksMarkup(items: PublicLink[]) {
  return html`<div class="space-y-10">
    ${groupLinkItemsByDay(items).map(
      (group) => html`<section>
        <h2 class="mb-4 font-sans text-xl font-medium tracking-tight text-foreground">
          ${group.dateLabel}
        </h2>
        <ol class="group/list list-decimal pl-6" start="${group.start}">
          ${group.items.map(linkRow)}
        </ol>
      </section>`,
    )}
  </div>`.toString();
}

function linkRow(link: PublicLink) {
  const url = new URL(link.url);
  // Match React's protection against script URLs when emitting a native anchor.
  const href = url.protocol === "javascript:" ? undefined : html`href="${link.url}"`;
  return html`<li
    data-link-id="${link.id}"
    class="group/entry relative py-2.5 pl-1 transition-opacity duration-150 ease-out group-has-hover/list:opacity-45 hover:opacity-100!"
  >
    <div class="rounded-sm px-1">
      <div class="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <a
          ${href}
          target="_blank"
          rel="noreferrer"
          class="font-medium leading-snug text-foreground underline-offset-4 transition-colors group-hover/entry:text-primary group-hover/entry:underline hover:text-primary hover:underline"
          >${link.title}</a
        >
        <span class="font-mono text-[11px] leading-none text-muted-foreground"
          >[${url.hostname.replace(/^www\./, "")}]</span
        >
      </div>
      <p class="mt-1 text-sm leading-6 text-muted-foreground">${link.reason}</p>
    </div>
  </li>`;
}

function groupLinkItemsByDay(items: PublicLink[]): LinkDayGroup[] {
  const groups: LinkDayGroup[] = [];
  let currentGroup: LinkDayGroup | undefined;

  items.forEach((item, index) => {
    const dateLabel = formatDate(item.createdAt) || "Unknown date";

    if (!currentGroup || currentGroup.dateLabel !== dateLabel) {
      currentGroup = { dateLabel, start: index + 1, items: [] };
      groups.push(currentGroup);
    }

    currentGroup.items.push(item);
  });

  return groups;
}
