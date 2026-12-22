// Exercise the published site or a running preview, including direct post URLs.
import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { expect } from "playwright/test";
import { checkTravel } from "./lighting.mjs";

const origin = process.argv[2];
assert.ok(origin, "Pass the blog origin");
const hidden = ["typescript-as-a-scripting-language", "making-this-site-faster"];

for (const engine of [chromium, webkit]) {
  const mobile = engine === webkit;
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({
      baseURL: origin,
      hasTouch: mobile,
      isMobile: mobile,
      viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      reducedMotion: mobile ? "reduce" : "no-preference",
    });
    const errors = [];
    const audio = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("request", (req) => {
      if (req.url().endsWith(".mp3")) audio.push(new URL(req.url()).pathname);
    });
    const button = (name) => page.getByRole("button", { name, exact: true });
    const coast = page.locator(".coast");
    await page.goto("/skills?view=plain", { waitUntil: "networkidle" });
    page.setDefaultTimeout(8000);
    await expect(page).toHaveURL(new URL("/", origin).href);
    await expect(page).toHaveTitle("caulk");
    await expect(coast).toBeVisible();
    assert(
      await page.evaluate(
        () =>
          document.body.scrollWidth <= innerWidth && document.body.scrollHeight <= innerHeight + 1,
      ),
    );
    await checkTravel(page, mobile);
    assert.deepEqual(audio, []);
    await button("Sound").click();
    await expect.poll(() => audio).toEqual(["/media/coast/sea.mp3"]);
    await button("Sound").click();
    await expect(button("Sound")).toHaveAttribute("aria-pressed", "false");
    await button("Begin").click();
    await button("Delete it").click();
    await expect(page.getByRole("status", { name: "Outcome" })).toContainText("evening");
    for (const id of ["byline", "cache", "review"]) {
      await button("Continue").click();
      await expect(coast).toHaveAttribute("data-scene", id);
      await page.locator(".choices button").first().click();
      const result = page.getByRole("status", { name: "Outcome" });
      await expect(result).toBeVisible();
      const first = await result.textContent();
      await button("Try again").click();
      await page.locator(".choices button").last().click();
      await expect(result).toBeVisible();
      await expect(result).not.toHaveText(first);
    }
    await button("Continue").click();
    await expect(coast).toHaveAttribute("data-scene", "ending");
    await expect(page.getByText("I want power.", { exact: false })).toBeVisible();
    await button("Back to the coast").click();
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.locator(".station[data-played=true]")).toHaveCount(3);
    if (mobile) await button("caulk").tap();
    else await page.keyboard.type("caulk");
    const command = page.getByRole("textbox", { name: "Command" });
    await expect(command).toBeFocused();
    await expect(command).toHaveValue("");
    await command.fill("git log");
    await command.press("Enter");
    await expect(page.getByRole("log")).toContainText("Run it on macOS");
    await command.press("ArrowUp");
    await expect(command).toHaveValue("git log");
    await command.press("Escape");
    await expect(coast).toHaveAttribute("data-scene", "bay");
    await page.keyboard.type("rome");
    const back = button("Return to the bay");
    await expect(back).toBeFocused();
    await back.click();
    await expect(button("Menu")).toBeFocused();
    await expect(page.locator(".title-page")).toBeInViewport();
    await button("Menu").click();
    await page.getByRole("link", { name: "Archive", exact: true }).click();
    const posts = page
      .getByRole("region", { name: "Writing" })
      .locator(".leaves")
      .getByRole("link");
    const input = page.getByRole("textbox", { name: "Search posts and topics" });
    await input.fill("no matches for this invented search");
    await expect(posts).toHaveCount(0);
    await input.fill("Nietzsche");
    await expect(posts.first()).toContainText("Nietzsche");
    await input.press("Escape");
    await page.getByRole("link", { name: "Home", exact: true }).click();
    await button("On Neo-Open Source Software and Nietzsche").click();
    await page.getByRole("link", { name: "Read the essay", exact: true }).click();
    await expect(page.locator("article > header h1")).toBeVisible();
    await expect(page.getByRole("status", { name: "Outcome" })).toContainText("Linux");
    if (mobile) {
      await button("On this page").tap();
      await button("And Nietzsche?").tap();
      const heading = page.getByRole("heading", { name: "And Nietzsche?" });
      await expect(heading).toBeInViewport();
      const bar = await page.locator("[data-toc-bar]").boundingBox();
      assert((await heading.boundingBox()).y >= bar.y + bar.height);
    } else {
      const toc = page.locator("aside [role=listbox]");
      await expect(toc).toBeVisible();
      const masthead = await page.getByRole("banner").boundingBox();
      assert((await toc.boundingBox()).y >= masthead.y + masthead.height);
    }
    await button("Toggle reading light").click();
    await expect(page.locator("html")).toHaveClass(/\blight\b/);
    await page.goBack();
    await expect(coast).toBeVisible();
    for (const slug of hidden) {
      for (const url of [`/posts/${slug}`, `/posts/${slug}.mdx`, `/og/posts/${slug}/image.webp`]) {
        const res = await page.request.get(url);
        assert.equal(res.status(), 404, url);
      }
    }
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      "verified navigation, scenes, decisions, keyboard, sound, persistence, search, reading and drafts",
    );
  } finally {
    await browser.close();
  }
}
