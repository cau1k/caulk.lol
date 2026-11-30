import assert from "node:assert/strict";
import { resolve } from "node:path";
import { expect } from "playwright/test";

/** Check actual composited color and transparent sky in both browser engines. */
export async function assertFooterPoster(page, origin, repository, name, theme) {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${origin}/footer.html?short&theme=${theme}`);
  await page.evaluate(() => document.fonts.ready);
  const artwork = page.locator("#footer-scene");
  await artwork.scrollIntoViewIfNeeded();
  const poster = artwork.locator("img");
  await expect(poster).toBeVisible();
  await poster.evaluate((image) => image.decode());
  // Clear the random star trails so the page background itself is sampled through the openings.
  await page.locator("canvas").evaluateAll((canvases) => {
    for (const canvas of canvases) canvas.style.visibility = "hidden";
  });
  const screenshot = await artwork.screenshot({
    path: resolve(repository, `test-results/footer/poster-${name}-${theme}.png`),
  });
  const pixels = await sampleScene(page, screenshot);
  assert.deepEqual(pixels.opening, pixels.sky, "the gap between columns shows the same sky");
  assert.ok(Math.max(...pixels.sky) - Math.min(...pixels.sky) < 12);
  assert.ok(
    theme === "light" ? pixels.sky[0] > 220 : pixels.sky[0] < 60,
    "the sky matches the page",
  );
  assert.ok(
    Math.abs(pixels.roofFigure[1] - pixels.sky[1]) > 25,
    "the central roof statue is visible against the sky at this viewport size",
  );
  assert.ok(
    Math.max(...pixels.trees) - Math.min(...pixels.trees) > 15,
    `the grove retains its leaf color: ${pixels.trees}`,
  );
  assert.ok(
    pixels.stone[1] > pixels.stone[0] + 2 && pixels.trees[1] > pixels.trees[0] + 8,
    `the green wash reaches both carved stone (${pixels.stone}) and leaves (${pixels.trees})`,
  );
  assert.deepEqual(errors, []);
}

/** Coordinates are fractions of the 16:9 first frame and stay stable at either export size. */
export function sampleScene(page, screenshot) {
  return page.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0);
    function at(x, y) {
      const pixels = context.getImageData(
        Math.floor(x * canvas.width),
        Math.floor(y * canvas.height),
        1,
        1,
      );
      return Array.from(pixels.data.slice(0, 3));
    }
    return {
      sky: at(0.36, 0.08),
      roofFigure: at(0.731, 0.195),
      opening: at(0.578, 0.42),
      farOpening: at(0.823, 0.428),
      stone: at(0.735, 0.27),
      trees: at(0.486, 0.4),
      traveler: at(0.364, 0.762),
      steps: at(0.29, 0.85),
      terrain: at(0.94, 0.8),
    };
  }, screenshot.toString("base64"));
}

/** The decorative sky can overlap links; measure the first visible geometry. */
export function firstSceneryTop(artwork) {
  return artwork.locator("img").evaluate(async (image) => {
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 180;
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    for (let y = 0; y < canvas.height; y++) {
      let opaque = 0;
      for (let x = 0; x < canvas.width; x++) {
        if (data[(y * canvas.width + x) * 4 + 3] > 128) opaque++;
      }
      if (opaque >= 3) {
        const bounds = image.getBoundingClientRect();
        return bounds.top + (y / canvas.height) * bounds.height;
      }
    }
    throw new Error("Footer poster contains no visible geometry");
  });
}
