// Exercise both the server's publication boundary and the hydrated coast.
// Run with a local preview URL or the deployed dev origin as the first argument.
import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { expect } from "playwright/test";
import { checkLighting } from "./lighting.mjs";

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
    page.on("request", (request) => {
      if (request.url().endsWith(".mp3")) audio.push(new URL(request.url()).pathname);
    });
    await page.goto("/skills?view=plain", { waitUntil: "networkidle" });
    page.setDefaultTimeout(8000);
    await expect(page).toHaveURL(new URL("/", origin).href);
    const button = (name) => page.getByRole("button", { name, exact: true });
    const posts = page.getByRole("region", { name: "Writing" }).getByRole("link");
    await expect(posts.first()).toBeVisible();
    const articles = await posts.evaluateAll((nodes) => nodes.map((link) => link.pathname));
    assert(!articles.some((path) => hidden.some((slug) => path.endsWith(slug))));
    assert.deepEqual(audio, []);
    assert(await page.evaluate(() => document.body.scrollWidth <= window.innerWidth));
    await button("Search posts").click();
    const input = page.getByRole("textbox", { name: "Search posts and topics" });
    await input.fill("no results for this invented search");
    await expect(posts).toHaveCount(0);
    await input.fill("Nietzsche");
    await expect(posts.first()).toContainText("Nietzsche");
    await input.press("Escape");
    await expect(button("Search posts")).toBeFocused();

    await button("Sound").click();
    await expect(button("Sound")).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => audio).toEqual(["/media/coast/sea.mp3"]);
    await checkLighting(page);
    await button("Sound").click();
    await expect(button("Sound")).toHaveAttribute("aria-pressed", "false");
    if (mobile) await button("Open command line").tap();
    else await page.keyboard.type("zero");
    const command = page.getByRole("textbox", { name: "Command" });
    await expect(command).toBeFocused();
    await expect(command).toHaveValue("");
    await command.fill("whoami");
    await command.press("Enter");
    await expect(page.getByRole("log")).toContainText("uid=0");
    await command.press("ArrowUp");
    await expect(command).toHaveValue("whoami");
    await command.press("Escape");
    if (!mobile) {
      // The end of "zero" must not turn the next mute into the start of "rome".
      await page.keyboard.press("m");
      await expect(button("Sound")).toHaveAttribute("aria-pressed", "true");
      await page.keyboard.press("m");
      await expect(button("Sound")).toHaveAttribute("aria-pressed", "false");
      await button("Open command line").focus();
      await page.keyboard.press("Backquote");
      await expect(command).toHaveValue("");
      await command.press("Escape");
      await expect(button("Open command line")).toBeFocused();
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.keyboard.type("rome");
      await expect(button("Return to the bay")).toBeInViewport();
      await expect(button("Return to the bay")).toBeFocused();
      await expect(page.locator("#footer-scene")).toBeInViewport({ ratio: 0.75 });
      // Sample both rectangles in one frame while smooth scrolling may still be in progress.
      assert(
        await button("Return to the bay").evaluate(
          (exit) =>
            exit.getBoundingClientRect().top >=
            document.querySelector("#footer-scene").getBoundingClientRect().bottom,
        ),
      );
      await button("Return to the bay").click();
      await expect(button("Visit Rome")).toBeFocused();
      await expect(button("Sound")).toHaveAttribute("aria-pressed", "false");
    }
    await page.keyboard.type(":");
    await expect(command).toHaveValue("");
    await command.fill("colorscheme monoglow");
    await command.press("Enter");
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    await command.fill(":q");
    await command.press("Enter");
    await expect(command).toHaveCount(0);
    await button("Toggle reading light").click();
    await button("Zero Caulk").click();
    await expect(page.getByText("Neovim btw.", { exact: true })).toBeVisible();
    await button("Search posts").click();
    await input.fill("Nietzsche");
    await posts.filter({ hasText: "On Neo-Open Source Software and Nietzsche" }).click();
    await expect(page.locator("article > header h1")).toBeVisible();
    if (!mobile) {
      const toc = page.locator("aside [role=listbox]");
      await expect(toc).toBeVisible();
      const masthead = await page.getByRole("banner").boundingBox();
      assert((await toc.boundingBox()).y >= masthead.y + masthead.height, "TOC overlaps masthead");
    }
    if (mobile) {
      await button("On this page").tap();
      await button("And Nietzsche?").tap();
      const heading = page.getByRole("heading", { name: "And Nietzsche?" });
      await expect(heading).toBeInViewport();
      const bar = await page.locator("[data-toc-bar]").boundingBox();
      assert((await heading.boundingBox()).y >= bar.y + bar.height);
    }
    await page.goBack();
    await expect(posts.first()).toBeVisible();
    await expect(button("Sound")).toHaveAttribute("aria-pressed", "false");
    await button("Read a random post").click();
    await expect(page.locator("article > header h1")).toBeVisible();
    assert(articles.includes(new URL(page.url()).pathname));
    for (const slug of hidden) {
      for (const url of [`/posts/${slug}`, `/posts/${slug}.mdx`, `/og/posts/${slug}/image.webp`]) {
        const res = await page.request.get(url);
        assert.equal(res.status(), 404, url);
      }
    }
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      "verified publication, search, sound, scene, terminal, footer and reading",
    );
  } finally {
    await browser.close();
  }
}
