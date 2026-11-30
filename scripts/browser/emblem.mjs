import assert from "node:assert/strict";
import { expect } from "playwright/test";

export async function assertFooterEmblem(page, origin) {
  await page.goto(`${origin}/footer.html`);
  const home = page.getByRole("contentinfo").getByRole("link", { name: "caulk.lol", exact: true });
  await expect(home).toHaveAttribute("href", "/");
  await home.scrollIntoViewIfNeeded();
  await expect
    .poll(() => home.evaluate((link) => link.getAnimations({ subtree: true }).length))
    .toBe(1);
  const rotation = await home.evaluateHandle((link) => {
    link.style.cssText = "background:var(--background); position:relative; z-index:100";
    const [animation] = link.getAnimations({ subtree: true });
    animation.pause();
    animation.currentTime = 0;
    return animation;
  });
  const [frames, frameTime, repeats] = await rotation.evaluate(({ effect }) => {
    const { duration, iterations } = effect.getTiming();
    const [{ easing }] = effect.getKeyframes();
    const frames = Number(/steps\((\d+)/.exec(easing)?.[1]);
    return [frames, Number(duration) / frames, iterations];
  });
  assert.ok(frames >= 48, "the silver mark shows at least 48 viewpoints per revolution");
  assert.equal(repeats, 1, "the mark turns once");
  const front = await home.screenshot();
  async function at(time) {
    await rotation.evaluate((animation, time) => {
      animation.currentTime = time;
    }, time);
    return home.screenshot();
  }
  assert.ok((await at(frameTime / 2)).equals(front), "each pose holds for a step");
  assert.ok(!(await at((frameTime * frames) / 4)).equals(front), "the turn exposes the edge");
  await rotation.evaluate((animation) => animation.finish());
  await expect
    .poll(() => home.evaluate((link) => link.getAnimations({ subtree: true }).length))
    .toBe(0);
  const portrait = home.locator("img");
  await expect(portrait).toBeVisible();
  await expect(portrait).toHaveAttribute("src", "/media/aristotle-front.webp");
  const settled = await portrait.elementHandle();

  const about = page.getByRole("link", { name: "About", exact: true });
  await about.click();
  await expect(about).toHaveAttribute("aria-current", "page");
  await home.scrollIntoViewIfNeeded();
  assert.ok(
    await portrait.evaluate((image, old) => image === old, settled),
    "navigation preserves the settled portrait",
  );
  assert.equal(await home.evaluate((link) => link.getAnimations({ subtree: true }).length), 0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const atlas = [];
  page.on("request", (request) => {
    if (request.url().endsWith("aristotle-turn.webp")) atlas.push(request.url());
  });
  await page.reload();
  await home.scrollIntoViewIfNeeded();
  await portrait.evaluate((image) => image.decode());
  await expect(portrait).toHaveAttribute("src", "/media/aristotle-front.webp");
  assert.equal(await home.evaluate((link) => link.getAnimations({ subtree: true }).length), 0);
  assert.deepEqual(atlas, [], "reduced motion only needs the solid portrait");

  const paint = await portrait.evaluate((image) => {
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    let opaque = 0,
      cool = 0,
      lit = 0,
      shaded = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 250) continue;
      opaque++;
      if (data[i + 2] > data[i] + 5) cool++;
      if (data[i + 2] > 200) lit++;
      if (data[i + 2] < 140) shaded++;
    }
    return {
      coverage: opaque / (data.length / 4),
      cool: cool / opaque,
      highlights: lit / opaque,
      shadows: shaded / opaque,
    };
  });
  assert.ok(paint.coverage > 0.4, "solid silver fills the engraved bust");
  assert.ok(
    paint.cool > 0.3 && paint.highlights > 0.03 && paint.shadows > 0.03,
    "moonlight separates the bright bevels from shaded metal",
  );
}
