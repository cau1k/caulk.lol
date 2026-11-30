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
    link.style.background = "var(--background)";
    return link
      .getAnimations({ subtree: true })
      .find((animation) => animation.effect.getTiming().iterations === Infinity);
  });
  assert.ok(
    await rotation.evaluate((animation) => Boolean(animation)),
    "the home mark rotates continuously without input",
  );
  const frame = await rotation.evaluate((animation) => {
    animation.pause();
    animation.currentTime = 0;
    const { duration } = animation.effect.getTiming();
    const [{ easing }] = animation.effect.getKeyframes();
    const steps = /steps\((\d+)/.exec(easing);
    return steps && Number(duration) / Number(steps[1]);
  });
  assert.ok(frame > 0, "the mark shows individually held frames");
  const front = await home.screenshot();
  await rotation.evaluate((animation, time) => {
    animation.currentTime = time;
  }, frame / 2);
  assert.deepEqual(await home.screenshot(), front, "the pose holds between steps");
  await rotation.evaluate((animation) => {
    animation.currentTime = Number(animation.effect.getTiming().duration) / 4;
  });
  assert.ok(
    !(await home.screenshot()).equals(front),
    "the quarter-turn exposes the side of the mark",
  );
  const about = page.getByRole("link", { name: "About", exact: true });
  await about.click();
  await expect(about).toHaveAttribute("aria-current", "page");
  assert.ok(
    await home.evaluate(
      (link, old) => link.getAnimations({ subtree: true }).includes(old),
      rotation,
    ),
    "navigation keeps the original rotation",
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(await home.evaluate((link) => link.getAnimations({ subtree: true }).length), 0);
}
