import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium, webkit } from "playwright";
import { expect } from "playwright/test";
import { assertShootingStarMotion } from "./motion.mjs";
import { assertMeteorAppearance } from "./meteor.mjs";
import { assertFooterResolution } from "./resolution.mjs";
import { assertFooterEmblem } from "./emblem.mjs";
import { assertFooterPoster, firstSceneryTop, sampleScene } from "./mask.mjs";
import { assertFooterPlayback, assertPendingTap, assertPosterHandoff } from "./scene.mjs";

const repository = fileURLToPath(new URL("../../", import.meta.url));
const blog = resolve(repository, "apps/blog");
let server;
let browser;
let safari;
let origin;

before(async () => {
  const requireBlog = createRequire(resolve(blog, "package.json"));
  const [{ createServer }, { default: react }, { default: tailwindcss }] = await Promise.all(
    ["vite", "@vitejs/plugin-react-swc", "@tailwindcss/vite"].map(
      (name) => import(pathToFileURL(requireBlog.resolve(name)).href),
    ),
  );
  server = await createServer({
    configFile: false,
    envDir: false,
    root: fileURLToPath(new URL("./fixtures", import.meta.url)),
    // Each concurrently running fixture owns its dependency scan and cache.
    cacheDir: resolve(repository, "node_modules/.vite/footer"),
    optimizeDeps: { entries: [fileURLToPath(new URL("./fixtures/footer.html", import.meta.url))] },
    publicDir: resolve(blog, "public"),
    resolve: {
      alias: {
        "@": resolve(blog, "src"),
        "@tanstack/react-router": requireBlog.resolve("@tanstack/react-router"),
      },
      dedupe: ["react", "react-dom"],
    },
    plugins: [tailwindcss(), react()],
    server: { host: "127.0.0.1", port: 0, fs: { allow: [repository] } },
    logLevel: "error",
  });
  await server.listen();
  const address = server.httpServer.address();
  assert.ok(address && typeof address !== "string");
  origin = `http://127.0.0.1:${address.port}`;
  browser = await chromium.launch({ executablePath: process.env.PERF_CHROMIUM });
  safari = await webkit.launch();
  await mkdir(resolve(repository, "test-results/footer"), { recursive: true });
});

after(async () => {
  await browser?.close();
  await safari?.close();
  await server?.close();
});

for (const touch of [false, true]) {
  const input = touch ? "a tap" : "hover or keyboard activation";
  test(`the colonnade pauses in place until ${input}`, async (t) => {
    const page = await browser.newPage({
      hasTouch: touch,
      isMobile: touch,
      viewport: { width: 480, height: 640 },
    });
    t.after(() => page.close());
    await assertFooterPlayback(page, origin, touch);
  });
}

test("a tap while the colonnade downloads starts playback when its model is ready", async (t) => {
  const page = await browser.newPage({ hasTouch: true, viewport: { width: 390, height: 844 } });
  t.after(() => page.close());
  await assertPendingTap(page, origin);
});

test("the first interactive frame matches the poster after a brief hover", async (t) => {
  const page = await browser.newPage({ viewport: { width: 480, height: 640 } });
  t.after(() => page.close());
  await assertPosterHandoff(page, origin);
});

for (const engine of ["chromium", "webkit"]) {
  for (const [width, deviceScaleFactor] of [
    [390, 3],
    [1440, 2],
  ]) {
    for (const theme of ["light", "dark"]) {
      test(`footer paints the colored poster in ${engine} at ${width}px in ${theme}`, async (t) => {
        const page = await (engine === "webkit" ? safari : browser).newPage({
          viewport: { width, height: 1000 },
          deviceScaleFactor,
          reducedMotion: "reduce",
        });
        t.after(() => page.close());
        await assertFooterPoster(page, origin, repository, `${engine}-${width}`, theme);
      });
    }
  }
}

for (const [width, deviceScaleFactor, asset] of [
  [390, 3, "colonnade.webp"],
  [1440, 1, "colonnade.webp"],
  [1440, 2, "colonnade@2x.webp"],
  [1920, 1, "colonnade@2x.webp"],
  [640, 3, "colonnade@2x.webp"],
]) {
  test(`footer selects sharp artwork at ${width}px and ${deviceScaleFactor}x density`, async (t) => {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      deviceScaleFactor,
      reducedMotion: "reduce",
    });
    t.after(() => page.close());
    await assertFooterResolution(page, origin, asset);
  });
}

test("shooting stars continue in page space offscreen and preserve explicit pauses", async (t) => {
  const page = await browser.newPage({
    viewport: { width: 800, height: 300 },
    reducedMotion: "no-preference",
  });
  t.after(() => page.close());
  await assertShootingStarMotion(page, origin);
});

for (const theme of ["light", "dark"]) {
  test(`shooting-star light is continuous and subdued in ${theme} mode`, async (t) => {
    const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
    t.after(() => page.close());
    await assertMeteorAppearance(page, origin, blog, theme, repository);
  });
}

for (const width of [320, 390, 640, 1440]) {
  for (const theme of ["light", "dark"]) {
    test(`footer remains readable at ${width}px in ${theme} mode`, async (t) => {
      const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: theme });
      t.after(() => page.close());
      const errors = [];
      const artworkRequests = [];
      const artworkResponses = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("request", (request) => {
        if (new URL(request.url()).pathname === "/media/colonnade.webp")
          artworkRequests.push(request.url());
      });
      page.on("response", (response) => {
        if (new URL(response.url()).pathname === "/media/colonnade.webp")
          artworkResponses.push(response);
      });
      await page.goto(`${origin}/footer.html?theme=${theme}`);
      const footer = page.getByRole("contentinfo");
      await footer.waitFor();
      await page.evaluate(() => document.fonts.ready);
      assert.equal(
        artworkRequests.length,
        0,
        "offscreen artwork must not compete with the page load",
      );
      await footer.scrollIntoViewIfNeeded();
      const pageWidth = await page.getByRole("main").boundingBox();
      const introduction = await footer.locator(":scope > div").first().boundingBox();
      assert.ok(
        Math.abs(introduction.x - pageWidth.x) < 1,
        "footer text aligns with the page column",
      );
      assert.ok(
        Math.abs(introduction.width - pageWidth.width) < 1,
        "footer text uses the page's constrained width",
      );

      // Measure glyphs rather than the grid cells: overflowing text can overlap
      // another column even when every cell itself fits inside the viewport.
      const headings = await footer.locator("h2").evaluateAll((elements) =>
        elements.map((element) => {
          const range = document.createRange();
          range.selectNodeContents(element);
          return range.getBoundingClientRect().toJSON();
        }),
      );
      headings
        .slice(1)
        .forEach((heading, index) =>
          assert.ok(
            heading.left - headings[index].right >= 8,
            "footer headings need at least 8px of clear space",
          ),
        );
      const dimensions = await footer.evaluate((element) => ({
        width: element.clientWidth,
        scrollWidth: element.scrollWidth,
      }));
      assert.ok(
        dimensions.scrollWidth <= dimensions.width + 1,
        "footer must not scroll horizontally",
      );

      const artwork = footer.locator("#footer-scene");
      await expect(artwork).toBeVisible();
      await expect.poll(() => artworkResponses.length).toBe(1);
      assert.ok(artworkResponses[0].ok(), "the poster must load successfully");
      await artworkResponses[0].finished();
      assert.equal(artworkRequests.length, 1, "the artwork loads once as it enters view");
      const bounds = await artwork.boundingBox();
      assert.equal(bounds.x, 0, "the artwork still reaches the viewport edge");
      assert.ok(
        Math.abs(bounds.width - (await page.locator("body").boundingBox()).width) < 1,
        "only the artwork spans the viewport",
      );
      assert.ok(
        Math.abs(bounds.width / bounds.height - 16 / 9) < 0.01,
        "the scene must occupy a 16:9 frame",
      );
      const nav = await footer.getByRole("navigation").boundingBox();
      const sceneryTop = await firstSceneryTop(artwork);
      assert.ok(
        nav.y + nav.height + 8 < sceneryTop,
        "visible scenery must remain clear of the links",
      );
      const copyright = footer.getByText(/caulk.lol ©/);
      const creditBounds = await copyright.boundingBox();
      assert.ok(
        creditBounds.y > bounds.y + bounds.height / 2,
        "copyright belongs near the bottom of the scenery",
      );
      assert.ok(
        creditBounds.y + creditBounds.height <= bounds.y + bounds.height,
        "copyright stays inside the scenery",
      );
      const textBounds = await footer
        .locator("a, p, h2")
        .evaluateAll((elements) =>
          elements.map((element) => element.getBoundingClientRect().toJSON()),
        );
      textBounds.forEach((box) =>
        assert.ok(
          box.x >= pageWidth.x && box.right <= pageWidth.x + pageWidth.width + 1,
          "all footer text stays inside the content column",
        ),
      );
      await assertColophonContrast(copyright);
      await footer.screenshot({
        path: resolve(repository, `test-results/footer/${width}-${theme}.png`),
      });
      assert.deepEqual(errors, []);
    });
  }
}

for (const theme of ["light", "dark"]) {
  test(`only colonnade openings reveal shooting stars within the scenery in ${theme} mode`, async (t) => {
    const page = await browser.newPage({
      viewport: { width: 1314, height: 1034 },
      deviceScaleFactor: 2,
      reducedMotion: "reduce",
    });
    t.after(() => page.close());
    await page.goto(`${origin}/footer.html?short&theme=${theme}`);
    const artwork = page.locator("#footer-scene");
    await artwork.scrollIntoViewIfNeeded();
    await expect(artwork).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await artwork.locator("img").evaluate((image) => image.decode());
    // An opaque probe on the real shooting-star canvas makes every transparent
    // opening obvious, independently of the random star positions.
    await page
      .locator("canvas")
      .nth(1)
      .evaluate((canvas) => {
        canvas.style.backgroundColor = "rgb(255, 0, 255)";
      });
    const screenshot = await artwork.screenshot({
      path: resolve(repository, `test-results/footer/openings-${theme}.png`),
    });
    const pixels = await sampleScene(page, screenshot);
    for (const opening of ["sky", "opening", "farOpening"]) {
      assert.deepEqual(pixels[opening], [255, 0, 255], `${opening} must reveal the shooting stars`);
    }
    for (const surface of ["stone", "trees", "traveler", "steps", "terrain"]) {
      const [red, green, blue] = pixels[surface];
      assert.ok(red < 235 || green > 35 || blue < 235, `stars leaked through ${surface}`);
    }
  });

  test(`footer artwork sits above shooting stars with a transparent sky in ${theme} mode`, async (t) => {
    const page = await browser.newPage({
      viewport: { width: 1314, height: 1034 },
      colorScheme: theme,
      reducedMotion: "reduce",
    });
    t.after(() => page.close());
    await page.goto(`${origin}/footer.html?short&theme=${theme}`);
    const footer = page.getByRole("contentinfo");
    await footer.waitFor();
    assert.equal(
      await footer.evaluate((element) => getComputedStyle(element).backgroundColor),
      "rgba(0, 0, 0, 0)",
      "the footer must leave the background star field visible",
    );
    const artwork = footer.locator("#footer-scene");
    await artwork.scrollIntoViewIfNeeded();
    await expect(artwork).toBeVisible();
    const canvases = page.locator("canvas");
    await expect(canvases).toHaveCount(2);
    // Include decorative canvases in hit testing without altering paint order.
    // This detects stacking-context mistakes that comparing z-index values misses.
    await canvases.evaluateAll((elements) => {
      elements.forEach((element) => {
        element.style.pointerEvents = "auto";
      });
    });
    await artwork.evaluate((element) => {
      element.style.pointerEvents = "auto";
    });
    for (const target of [artwork, footer.getByText(/caulk.lol ©/)]) {
      await target.scrollIntoViewIfNeeded();
      assert.ok(
        await target.evaluate((element) => {
          const box = element.getBoundingClientRect();
          const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
          return top === element || element.contains(top);
        }),
        "artwork must paint above shooting stars, with copyright above the artwork",
      );
    }
  });

  test(`scenery peeks into the initial short-page viewport in ${theme} mode`, async (t) => {
    const page = await browser.newPage({
      viewport: { width: 1314, height: 1034 },
      colorScheme: theme,
    });
    t.after(() => page.close());
    await page.goto(`${origin}/footer.html?short&theme=${theme}`);
    await page.evaluate(() => document.fonts.ready);
    const footer = page.getByRole("contentinfo");
    const artwork = footer.locator("#footer-scene");
    await expect(artwork).toBeVisible();
    const sceneryTop = await firstSceneryTop(artwork);
    const visibleHeight = page.viewportSize().height - sceneryTop;
    assert.ok(
      visibleHeight >= 24 && visibleHeight <= 180,
      `only a little scenery should appear without scrolling; found ${visibleHeight.toFixed(1)}px`,
    );
    assert.equal(await page.evaluate(() => scrollY), 0, "visibility must not require scrolling");
    assert.ok(
      (await footer.getByText(/caulk.lol ©/).boundingBox()).y > page.viewportSize().height,
      "copyright stays at the page bottom",
    );
    await page.screenshot({ path: resolve(repository, `test-results/footer/fold-${theme}.png`) });
  });
}

/** Resolve actual theme colors through the browser, then apply WCAG contrast math. */
async function assertColophonContrast(copyright) {
  const contrast = await copyright.evaluate((element) => {
    const row = element.parentElement;
    const context = document.createElement("canvas").getContext("2d");
    if (!context) throw new Error("Missing color measurement context");
    const pixels = (color) => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      return Array.from(context.getImageData(0, 0, 1, 1).data);
    };
    const luminance = (rgba) =>
      rgba
        .slice(0, 3)
        .map((value) => {
          const channel = value / 255;
          return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
        })
        .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
    return {
      rowAlpha: pixels(getComputedStyle(row).backgroundColor)[3],
      rowShadow: getComputedStyle(row).boxShadow,
      groups: Array.from(row.querySelectorAll("p"), (paragraph) => {
        const style = getComputedStyle(paragraph);
        const background = pixels(style.backgroundColor);
        const backgroundLuminance = luminance(background);
        const foreground = luminance(pixels(style.color));
        return {
          bounds: paragraph.getBoundingClientRect().toJSON(),
          alpha: background[3],
          shadow: style.boxShadow,
          shadowColor: style.getPropertyValue("--tw-shadow-color"),
          shadowAlpha: pixels(style.getPropertyValue("--tw-shadow-color"))[3],
          ratio:
            (Math.max(foreground, backgroundLuminance) + 0.05) /
            (Math.min(foreground, backgroundLuminance) + 0.05),
        };
      }),
    };
  });
  assert.equal(contrast.rowAlpha, 0, "the gap between text groups must reveal the artwork");
  assert.equal(contrast.rowShadow, "none", "a shared shadow must not bridge the gap");
  const [copyrightBounds, timingBounds] = contrast.groups.map((group) => group.bounds);
  assert.ok(
    timingBounds.left - copyrightBounds.right >= 32 ||
      timingBounds.top - copyrightBounds.bottom >= 16,
    "copyright and timings need space between their separate backings",
  );
  contrast.groups.forEach(({ alpha, shadow, shadowColor, shadowAlpha, ratio }) => {
    assert.equal(alpha, 255, "each text group retains its own solid contrast backing");
    assert.notEqual(shadow, "none", "each text group needs its own soft shadow");
    assert.ok(shadowColor, "the theme supplies the shadow color");
    assert.ok(shadowAlpha >= 128 && shadowAlpha <= 204, "shadows must be partly transparent");
    assert.ok(ratio >= 4.5, `colophon contrast ${ratio.toFixed(2)} must meet 4.5:1`);
  });
}

for (const engine of ["chromium", "webkit"]) {
  test(`the home mark turns once and settles on its silver profile in ${engine}`, async (t) => {
    const page = await (engine === "webkit" ? safari : browser).newPage();
    t.after(() => page.close());
    await assertFooterEmblem(page, origin);
  });
}
