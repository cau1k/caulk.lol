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
    await page.keyboard.press("Escape");
  }
  await station.click();
  await expect(coast).toHaveAttribute("data-scene", "cache");
  await page.getByRole("button", { name: "Back to the coast" }).click();
  await expect(coast).toHaveAttribute("data-scene", "bay");
}
