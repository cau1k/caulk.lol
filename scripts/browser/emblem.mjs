import assert from "node:assert/strict";
import { expect } from "playwright/test";

export async function assertFooterEmblem(page, origin) {
  await page.goto(`${origin}/footer.html`);
  const home = page.getByRole("link", { name: "caulk.lol", exact: true });
  const about = page.getByRole("link", { name: "About", exact: true });
  await expect(home).toHaveAttribute("href", "/");
  await home.scrollIntoViewIfNeeded();
  const layer = home.locator(".footer-emblem > span");
  await expect.poll(() => layer.evaluate((el) => el.getAnimations()[0]?.playState)).toBe("running");
  const animation = await layer.evaluateHandle((el) => el.getAnimations()[0]);
  const timing = await animation.evaluate((spin) => ({
    duration: spin.effect.getTiming().duration,
    forever: spin.effect.getTiming().iterations === Infinity,
  }));
  assert.deepEqual(timing, { duration: 6000, forever: true });
  const frames = await animation.evaluate((spin) => {
    spin.pause();
    return [0, 40, 1004, 4300, 5700, 7004, 10300, 11700].map((time) => {
      spin.currentTime = time;
      return Number(getComputedStyle(spin.effect.target).getPropertyValue("--emblem-frame"));
    });
  });
  assert.deepEqual(
    frames,
    [0, 0, 12, 48, 48, 12, 48, 48],
    "each turn holds its front for two seconds",
  );
  await animation.evaluate((spin) => {
    spin.currentTime = 0;
    spin.playbackRate = 8;
    spin.play();
  });
  await expect
    .poll(() => animation.evaluate((spin) => spin.currentTime), { timeout: 6000 })
    .toBeGreaterThan(12000);
  await page.evaluate(() => scrollTo(0, 0));
  await expect.poll(() => animation.evaluate((spin) => spin.playState)).toBe("paused");

  await about.click();
  await expect(about).toHaveAttribute("aria-current", "page");
  await home.scrollIntoViewIfNeeded();
  await expect.poll(() => animation.evaluate((spin) => spin.playState)).toBe("running");
  assert.ok(await layer.evaluate((el, original) => el.getAnimations()[0] === original, animation));
  // Start inside the automatic face-on hold to exercise the time-to-angle mapping.
  await animation.evaluate((spin) => {
    spin.pause();
    spin.playbackRate = 1;
    spin.currentTime = 5100;
  });
  const { x, y, width, height } = await home.boundingBox();
  const center = x + width / 2,
    middle = y + height / 2;
  await page.mouse.move(center, middle);
  await page.mouse.down();
  await page.mouse.move(center + width / 4, middle);
  const pose = () =>
    layer.evaluate((el) => Number(getComputedStyle(el).getPropertyValue("--emblem-frame")));
  assert.equal(await pose(), 6, "dragging right from a pause turns from the full pose");
  await page.mouse.move(center - width / 4, middle);
  assert.equal(await pose(), 42, "dragging left wraps around the same axis");
  await page.mouse.up();
  await expect(about).toHaveAttribute("aria-current", "page");
  await expect.poll(() => animation.evaluate((spin) => spin.playState)).toBe("running");
  const released = await animation.evaluate((spin) => spin.currentTime % 6000);
  assert.ok(released >= 3500 && released < 4500, "release continues from the scrubbed pose");
  await home.click();
  await expect(home).toHaveAttribute("aria-current", "page");
  await about.click();
  await home.focus();
  await page.keyboard.press("Enter");
  await expect(home).toHaveAttribute("aria-current", "page");

  await page.emulateMedia({ reducedMotion: "reduce" });
  const requests = [];
  page.on("request", (request) => {
    if (request.url().endsWith("aristotle-turn.webp")) requests.push(request.url());
  });
  // The portrait sits above the colonnade. It must accept the first drag before
  // the neighboring scene's lazy-load observer reports an intersection.
  await page.addInitScript(() => {
    const observe = IntersectionObserver.prototype.observe;
    IntersectionObserver.prototype.observe = function (element) {
      if (element.id !== "footer-scene") observe.call(this, element);
    };
  });
  await page.reload();
  await home.scrollIntoViewIfNeeded();
  const portrait = home.locator("img");
  await portrait.evaluate((image) => image.decode());
  await expect(portrait).toBeVisible();
  await assertEmeraldPortrait(portrait);
  assert.deepEqual(requests, [], "the reduced-motion portrait uses no atlas until a drag");
  await home.dragTo(home, {
    sourcePosition: { x: width / 2, y: height / 2 },
    targetPosition: { x: (width * 3) / 4, y: height / 2 },
  });
  await expect.poll(pose).toBe(6);
  await expect.poll(() => layer.evaluate((el) => el.getAnimations()[0].playState)).toBe("paused");
  await expect(layer).toBeVisible();
  assert.ok(requests.length > 0, "explicit drag can turn the reduced-motion portrait");
}

async function assertEmeraldPortrait(portrait) {
  const paint = await portrait.evaluate((image) => {
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    let opaque = 0,
      green = 0,
      silver = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 250) continue;
      opaque++;
      const r = data[i],
        g = data[i + 1],
        b = data[i + 2];
      if (g > r + 14 && g > b + 7) green++;
      const low = Math.min(r, g, b);
      if (low > 160 && Math.max(r, g, b) - low < 36) silver++;
    }
    return { coverage: opaque / (data.length / 4), green: green / opaque, silver: silver / opaque };
  });
  assert.ok(paint.coverage > 0.4, "opaque metal fills the engraved bust");
  assert.ok(
    paint.green > 0.5 && paint.silver > 0.04,
    "silver glints remain visible on the emerald",
  );
}
