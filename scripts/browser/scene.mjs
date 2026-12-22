import assert from "node:assert/strict";
import { expect } from "playwright/test";

export async function assertFooterPlayback(page, origin, touch = false) {
  // Count actual Three.js draws, independently of stars, the logo, and the button state.
  await page.addInitScript(() => {
    const clear = WebGL2RenderingContext.prototype.clear;
    WebGL2RenderingContext.prototype.clear = function (mask) {
      this.canvas.sceneClears = (this.canvas.sceneClears ?? 0) + 1;
      return clear.call(this, mask);
    };
  });
  const models = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.endsWith(".glb")) models.push(request.url());
  });
  await page.goto(`${origin}/footer.html`);
  await page.getByRole("contentinfo").waitFor();
  assert.equal(models.length, 0);
  const artwork = page.locator("#footer-scene");
  await artwork.scrollIntoViewIfNeeded();
  const poster = artwork.locator("img");
  await expect(poster).toBeVisible({ timeout: 3000 });
  await poster.evaluate((image) => image.decode());
  assert.equal(models.length, 0, "reading the footer only loads its colored still");
  const canvas = artwork.locator("canvas");
  await expect(canvas).toHaveCount(0);
  const control = artwork.getByRole("button", { name: "Animate colonnade" });
  await expect(control).toHaveAttribute("aria-pressed", "false");
  if (touch) await control.tap();
  else await control.hover();
  await expect(canvas).toBeVisible({ timeout: 30000 });
  await expect(poster).toBeHidden();
  const original = await canvas.evaluateHandle((element) => {
    // Keep the independently moving stars behind this transparent canvas out of the comparison.
    element.style.background = "#161616";
    return element;
  });
  const first = await canvas.evaluate((element) => element.sceneClears);
  await expect(control).toHaveAttribute("aria-pressed", "true");
  await expect
    .poll(() => canvas.evaluate((el) => el.sceneClears), { timeout: 30000 })
    .toBeGreaterThan(first + 1);

  if (!touch) {
    // Hover already brought the canvas into view. Capture the same rectangle
    // twice without waiting for another scroll and layout check per GPU frame.
    const clip = await canvas.boundingBox();
    assert.ok(clip);
    const pose = await page.screenshot({ clip });
    await expect
      .poll(async () => !(await page.screenshot({ clip })).equals(pose), { timeout: 30000 })
      .toBe(true);
  }
  if (touch) await control.tap();
  else await page.mouse.move(-1, -1);
  await expect(control).toHaveAttribute("aria-pressed", "false");
  await assertStill(canvas);
  if (!touch) {
    await control.focus();
    await page.keyboard.press("Space");
    await expect(control).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Enter");
    await expect(control).toHaveAttribute("aria-pressed", "false");
    await assertStill(canvas);
  }
  const about = page.getByRole("link", { name: "About", exact: true });
  await about.click();
  await expect(about).toHaveAttribute("aria-current", "page");
  assert.ok(await canvas.evaluate((element, before) => element === before, original));
  await original.dispose();
  assert.equal(models.length, 1);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(poster).toBeVisible();
  await expect(canvas).toBeHidden();
  await expect(page.getByRole("link", { name: "Watch camera loop" })).toHaveAttribute(
    "href",
    "/media/colonnade.mp4",
  );
}

export async function assertPendingTap(page, origin) {
  const { promise, resolve: release } = Promise.withResolvers();
  await page.route("**/media/colonnade.glb", async (route) => {
    await promise;
    await route.continue();
  });
  await page.goto(`${origin}/footer.html`);
  const artwork = page.locator("#footer-scene");
  await artwork.scrollIntoViewIfNeeded();
  const control = artwork.getByRole("button", { name: "Animate colonnade" });
  try {
    await control.tap();
    const poster = artwork.locator("img");
    await expect(poster).toBeVisible();
    await poster.evaluate((image) => image.decode());
    await expect(artwork.locator("canvas")).toHaveCount(0);
  } finally {
    release();
  }
  await expect(control).toHaveAttribute("aria-pressed", "true", { timeout: 30000 });
}

/** A quick hover can end before the model arrives. Its first, paused frame
 * should replace the poster in the same pose and with the same material colors. */
export async function assertPosterHandoff(page, origin) {
  const { promise, resolve: release } = Promise.withResolvers();
  await page.route("**/media/colonnade.glb", async (route) => {
    await promise;
    await route.continue();
  });
  await page.goto(`${origin}/footer.html`);
  const artwork = page.locator("#footer-scene");
  await artwork.scrollIntoViewIfNeeded();
  await artwork.locator("img").evaluate((image) => image.decode());
  // An opaque background isolates the two images from the moving star field.
  await artwork.evaluate((element) => {
    element.style.background = "#283142";
  });
  const before = await artwork.screenshot();
  const control = artwork.getByRole("button", { name: "Animate colonnade" });
  try {
    const requested = page.waitForRequest("**/media/colonnade.glb");
    await control.hover();
    await requested;
    await page.mouse.move(-1, -1);
  } finally {
    release();
  }
  await expect(artwork.locator("canvas")).toBeVisible({ timeout: 30000 });
  await expect(control).toHaveAttribute("aria-pressed", "false");
  const after = await artwork.screenshot();
  const difference = await page.evaluate(
    async (frames) => {
      // Compare downsampled frames to tolerate antialiasing and WebP compression.
      const [poster, canvas] = await Promise.all(
        frames.map(async (frame) => {
          const image = new Image();
          image.src = `data:image/png;base64,${frame}`;
          await image.decode();
          const sample = document.createElement("canvas");
          sample.width = 64;
          sample.height = 36;
          const ctx = sample.getContext("2d");
          ctx.drawImage(image, 0, 0, 64, 36);
          // Outline, text overlays, and empty sky are outside this central landscape band.
          return ctx.getImageData(0, 8, 64, 21).data;
        }),
      );
      let sum = 0;
      for (let i = 0; i < poster.length; i++) sum += Math.abs(poster[i] - canvas[i]);
      return sum / (poster.length * 0.75);
    },
    [before, after].map((frame) => frame.toString("base64")),
  );
  assert.ok(
    difference < 9,
    `poster and initial GPU frame differ by ${difference.toFixed(1)} RGB levels`,
  );
}

async function assertStill(canvas) {
  // Let the initial ResizeObserver deliver its static frame before measuring an idle span.
  const [start, end] = await canvas.evaluate(async (element) => {
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const before = element.sceneClears;
    await new Promise((resolve) => setTimeout(resolve, 350));
    return [before, element.sceneClears];
  });
  assert.ok(start > 0, "the textured still has been rendered");
  assert.equal(end, start, "the idle colonnade should hold its last frame");
}
