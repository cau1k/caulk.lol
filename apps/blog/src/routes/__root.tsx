import {
  createRootRoute,
  HeadContent,
  Outlet,
  Scripts,
  useRouterState,
} from "@tanstack/react-router";
import { RootProvider } from "fumadocs-ui/provider/tanstack";
import type { ReactNode } from "react";
import { Journal } from "@/components/journal";
import { NotFound } from "@/components/not-found";
// Keep global and theme CSS in the entry's manifest so both are available in
// the first response, without a late stylesheet fetch during hydration.
import "@/styles/app.css";
import "@/components/journal/style.css";

const siteRumScript = `(function () {
  var excluded = { '/analytics': true };
  function report() {
    var pathname = window.location.pathname;
    if (excluded[pathname] || !navigator.sendBeacon) return;
    var entry = performance.getEntriesByType('navigation')[0];
    if (!entry || entry.loadEventEnd <= 0) return;
    navigator.sendBeacon(
      '/api/analytics/rum',
      new Blob([
        JSON.stringify({
          pathname: pathname,
          referrer: document.referrer,
          durationMs: entry.loadEventEnd - entry.startTime,
        }),
      ], { type: 'application/json' }),
    );
  }
  function queueReport() {
    window.setTimeout(report, 0);
  }
  if (document.readyState === 'complete') queueReport();
  else window.addEventListener('load', queueReport, { once: true });
})();`;

export const Route = createRootRoute({
  notFoundComponent: NotFound,
  head: () => ({
    meta: [
      {
        charSet: "utf-8",
      },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1",
      },
      {
        title: "caulk.lol",
      },
    ],
    links: [
      {
        rel: "preload",
        href: "/fonts/cmu-serif/cmunbx-webfont-latin-core.woff2",
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous",
      },
      {
        rel: "preload",
        href: "/fonts/cmu-sans/cmunss-webfont-latin-core.woff2",
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous",
      },
      {
        rel: "preload",
        href: "/fonts/cmu-sans/cmunsx-webfont-latin-core.woff2",
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous",
      },
    ],
  }),
  component: RootComponent,
});

function RootComponent() {
  return (
    <RootDocument>
      <Outlet />
    </RootDocument>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const admin = pathname.startsWith("/admin");
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {admin && (
          <script>
            {`(function () {
  try {
    var stored =
      localStorage.getItem('theme') ||
      localStorage.getItem('fumadocs-theme') ||
      localStorage.getItem('fd-theme');
    var theme = stored === 'light' || stored === 'dark' ? stored : null;
    if (!theme) {
      theme = window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
    }
    if (theme === 'dark') document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  } catch (e) {}
})();`}
          </script>
        )}
        <HeadContent />
      </head>
      <body className="flex flex-col min-h-screen">
        <script>{siteRumScript}</script>
        <RootProvider
          search={{ enabled: false }}
          theme={
            admin
              ? undefined
              : {
                  storageKey: "caulk:paper",
                  defaultTheme: "light",
                  enableSystem: false,
                  hotKey: false,
                }
          }
        >
          {admin ? children : <Journal pathname={pathname}>{children}</Journal>}
        </RootProvider>
        <Scripts />
      </body>
    </html>
  );
}
