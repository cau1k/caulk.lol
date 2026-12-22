import { expect } from "playwright/test";

export async function checkLighting(page) {
  const sky = page.getByRole("button", { name: "Change the time of day" });
  const light = page.getByRole("button", { name: "Toggle reading light" });
  const html = page.locator("html");
  const day = page.locator(".plate:first-child");
  const night = page.locator(".moonlight");
  for (const image of [day, night]) await expect(image).toHaveJSProperty("naturalWidth", 1536);
  await expect(day).toHaveCSS("opacity", "1");
  await expect(night).toHaveCSS("opacity", "0");
  await expect(html).toHaveClass(/\blight\b/);
  await sky.click();
  await expect(html).toHaveClass(/\bdark\b/);
  await page.reload({ waitUntil: "networkidle" });
  await expect(html).toHaveClass(/\bdark\b/);
  await expect(day).toHaveCSS("opacity", "0");
  await expect(night).toHaveCSS("opacity", "1");
  await light.click();
  await expect(html).toHaveClass(/\blight\b/);
  const temple = page.getByRole("button", { name: "Play the temple" });
  await temple.click();
  await expect(temple).toHaveAttribute("data-note-played", "2");
  await temple.press("Enter");
  await expect(temple).toHaveAttribute("data-note-played", "1");
}
