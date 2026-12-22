import assert from "node:assert/strict";
import { expect } from "playwright/test";

/** Native srcset chooses one poster for the viewport and pixel density. Hold its
 * response to verify the reserved scene size before any pixels have arrived. */
export async function assertFooterResolution(page, origin, asset) {
  const requests = [];
  const { promise, resolve: release } = Promise.withResolvers();
  await page.route(/\/media\/colonnade(?:@2x)?\.webp$/, async (route) => {
    requests.push(new URL(route.request().url()).pathname);
    await promise;
    await route.continue();
  });
  await page.goto(`${origin}/footer.html?theme=dark`);
  await page.getByRole("contentinfo").waitFor();
  await page.evaluate(() => document.fonts.ready);
  const artwork = page.locator("#footer-scene");
  const reserved = await artwork.boundingBox();
  const documentHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  assert.deepEqual(requests, [], "neither resolution should load before the footer approaches");
  try {
    await artwork.scrollIntoViewIfNeeded();
    await expect.poll(() => requests.length).toBe(1);
    assert.deepEqual(requests, [`/media/${asset}`], "only the selected resolution downloads");
    const pending = await artwork.boundingBox();
    assert.equal(pending.width, reserved.width);
    assert.equal(pending.height, reserved.height, "reserve the full frame while the poster loads");
  } finally {
    release();
  }
  const poster = artwork.locator("img");
  const decoded = await poster.evaluate(async (image) => {
    await image.decode();
    const bitmap = await createImageBitmap(image);
    const size = [bitmap.width, bitmap.height];
    bitmap.close();
    return size;
  });
  assert.deepEqual(decoded, asset.includes("@2x") ? [3200, 1800] : [1600, 900]);
  assert.equal((await artwork.boundingBox()).height, reserved.height);
  assert.equal(await page.evaluate(() => document.documentElement.scrollHeight), documentHeight);
  assert.deepEqual(requests, [`/media/${asset}`]);
}
