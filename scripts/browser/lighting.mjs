import { expect } from "playwright/test";

export async function checkLighting(page) {
  const sky = page.getByRole("button", { name: "Change the time of day" });
  const light = page.getByRole("button", { name: "Toggle reading light" });
  const html = page.locator("html");
  await expect(html).toHaveClass(/\blight\b/);
  await sky.click();
  await expect(html).toHaveClass(/\bdark\b/);
  await page.reload({ waitUntil: "networkidle" });
  await expect(html).toHaveClass(/\bdark\b/);
  await light.click();
  await expect(html).toHaveClass(/\blight\b/);
  await page.getByRole("button", { name: "Play the temple" }).click();
  await expect(page.locator(".temple")).toHaveAttribute("data-note-played", /\d/);
}
