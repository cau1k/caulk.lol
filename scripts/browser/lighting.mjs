import { expect } from "playwright/test";

export async function checkTravel(page, mobile) {
  const coast = page.locator(".coast");
  const station = page.getByRole("button", { name: "Prompt caching sucks" });
  await expect(coast).toHaveAttribute("data-scene", "bay");
  const image = coast.locator(".plate");
  await expect
    .poll(() => image.evaluate((el) => [el.naturalWidth, el.naturalHeight]))
    .toEqual(mobile ? [941, 1672] : [1672, 941]);
  const sun = page.getByRole("button", { name: "Eclipse", exact: true });
  if (mobile) {
    // Check actual hit targets. A label can be inside the viewport and
    // still block the sun when the phone is rotated.
    for (const [width, height] of [
      [320, 568],
      [568, 320],
      [600, 570],
      [390, 844],
    ]) {
      await page.setViewportSize({ width, height });
      await expect
        .poll(() =>
          page.locator(".station, .place, .solar, .begin").evaluateAll((nodes) =>
            nodes.every((node) => {
              const r = node.getBoundingClientRect();
              return (
                r.left >= 0 &&
                r.right <= innerWidth &&
                r.top >= 0 &&
                r.bottom <= innerHeight &&
                node.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
              );
            }),
          ),
        )
        .toBe(true);
    }
  }
  await sun.click();
  await expect(sun).toHaveAttribute("aria-pressed", "true");
  await sun.click();
  await expect(sun).toHaveAttribute("aria-pressed", "false");
  if (!mobile) {
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    await page.mouse.wheel(0, 280);
    await page.keyboard.press("Escape");
    await expect(coast).toHaveAttribute("data-scene", "bay");
    await station.hover();
    await expect(coast).toHaveAttribute("data-preview", "cache");
    await page.mouse.wheel(0, 280);
    await expect(coast).toHaveAttribute("data-scene", "reply");
    await page.keyboard.press("ArrowRight");
    await expect(coast).toHaveAttribute("data-scene", "byline");
    await page.keyboard.press("k");
    await expect(coast).toHaveAttribute("data-scene", "reply");
    await page.keyboard.press("Escape");
    await expect(coast).toHaveAttribute("data-scene", "bay");
    await page.mouse.move(950, 660);
    await page.mouse.down();
    await page.mouse.move(590, 690, { steps: 8 });
    await page.mouse.up();
    await expect(coast).toHaveAttribute("data-scene", "reply");
    await flickAndReturn(page);
  }
  await station.click();
  await expect(coast).toHaveAttribute("data-scene", "cache");
  await page.getByRole("button", { name: "Back to the coast" }).click();
  await expect(coast).toHaveAttribute("data-scene", "bay");
}

// A synthetic click bypasses Chromium's suppression of taps after a fling.
// Send both gestures through the compositor with no settling time between them.
async function flickAndReturn(page) {
  const client = await page.context().newCDPSession(page);
  const dispatch = (type, ...touchPoints) =>
    client.send("Input.dispatchTouchEvent", { type, touchPoints });
  try {
    await client.send("Emulation.setTouchEmulationEnabled", { enabled: true });
    await dispatch("touchStart", { x: 1080, y: 380 });
    for (let i = 1; i <= 6; i++) await dispatch("touchMove", { x: 1080 - i * 55, y: 380 + i });
    await dispatch("touchEnd");
    await expect(page.locator(".coast")).toHaveAttribute("data-scene", "byline");
    const rect = await page.getByRole("button", { name: "Back to the coast" }).boundingBox();
    await dispatch("touchStart", { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });
    await dispatch("touchEnd");
    await expect(page.locator(".coast")).toHaveAttribute("data-scene", "bay");
  } finally {
    await client.send("Emulation.setTouchEmulationEnabled", { enabled: false });
    await client.detach();
  }
}
