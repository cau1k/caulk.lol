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
  const canvas = artwork.locator("canvas");
  await expect(canvas).toBeVisible({ timeout: 30000 });
  await page.evaluate(() => document.fonts.ready);
  await assertStill(canvas);
  const control = artwork.getByRole("button", { name: "Animate colonnade" });
  await expect(control).toHaveAttribute("aria-pressed", "false");
  const original = await canvas.evaluateHandle((element) => {
    // Keep the independently moving stars behind this transparent canvas out of the comparison.
    element.style.background = "#161616";
    return element;
  });
  const first = await canvas.evaluate((element) => element.sceneClears);
  if (touch) await control.tap();
  else await control.hover();
  await expect(control).toHaveAttribute("aria-pressed", "true");
  await expect
    .poll(() => canvas.evaluate((el) => el.sceneClears), { timeout: 30000 })
    .toBeGreaterThan(first + 1);

  if (!touch) {
    const pose = await canvas.screenshot();
    await expect
      .poll(async () => !(await canvas.screenshot()).equals(pose), { timeout: 30000 })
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
  } finally {
    release();
  }
  await expect(control).toHaveAttribute("aria-pressed", "true", { timeout: 30000 });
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
