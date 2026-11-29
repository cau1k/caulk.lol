import assert from "node:assert/strict";
import { chromium } from "playwright";

/** Use the site's footer metric on the first navigation to each fresh Worker. */
export async function measureColdLinks(startWorker, count, fixtures) {
  assert.ok(Number.isSafeInteger(count) && count > 0, "--cold-links requires a positive integer");
  const browser = await chromium.launch({ executablePath: process.env.PERF_CHROMIUM });
  const samples = [];
  try {
    for (let i = 0; i < count; i++) {
      const worker = await startWorker();
      try {
        await worker.ready;
        const origin = await worker.url;
        // Wrangler can announce readiness while its proxy is still starting.
        // This Node request to ASSETS never touches the blog Worker or Chrome.
        const asset = await fetch(
          new URL("/fonts/cmu-serif/cmunbx-webfont-latin-core.woff2", origin),
        );
        assert.equal(asset.status, 200);
        await asset.arrayBuffer();

        const page = await browser.newPage({ colorScheme: "dark" });
        try {
          const response = await page.goto(new URL("/links", origin).href);
          assert.equal(response.status(), 200);
          const documentLinks = await page.evaluate(
            (html) => {
              const doc = new DOMParser().parseFromString(html, "text/html");
              return Array.from(doc.querySelectorAll("main ol li a"), (a) =>
                a.getAttribute("href"),
              );
            },
            await response.text(),
          );
          await page.waitForFunction(() => document.querySelector("#theme-toggle-input")?.checked);
          for (const link of fixtures) {
            assert.ok(documentLinks.includes(link.url), "First response missing " + link.url);
            assert.equal(
              await page
                .locator("main")
                .getByRole("link", { name: link.title, exact: true })
                .getAttribute("href"),
              link.url,
            );
          }
          const sample = await page.evaluate(() => {
            const [nav] = performance.getEntriesByType("navigation");
            return {
              document: nav.responseEnd - nav.requestStart,
              load: nav.loadEventEnd - nav.startTime,
            };
          });
          samples.push(sample);
          console.log(
            `Cold /links ${i + 1}: document ${sample.document.toFixed(1)} ms, browser load ${sample.load.toFixed(1)} ms`,
          );
        } finally {
          // browser.newPage() owns a fresh context, including its HTTP cache.
          await page.close();
        }
      } finally {
        await worker.dispose();
      }
    }
  } finally {
    await browser.close();
  }
  for (const metric of ["document", "load"]) {
    const values = samples.map((sample) => sample[metric]).sort((a, b) => a - b);
    const median = (values[Math.floor((count - 1) / 2)] + values[Math.floor(count / 2)]) / 2;
    console.log(
      `${metric}: median ${median.toFixed(1)} ms, p95 ${values[Math.ceil(count * 0.95) - 1].toFixed(1)} ms (${count} fresh Workers)`,
    );
  }
}
