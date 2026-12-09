import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { expect } from "playwright/test";

const repository = fileURLToPath(new URL("../../", import.meta.url));
const blog = resolve(repository, "apps/blog");
let server;
let browser;
let origin;

before(async () => {
  const requireBlog = createRequire(resolve(blog, "package.json"));
  const [{ createServer }, { default: react }, { default: tailwindcss }] = await Promise.all(
    ["vite", "@vitejs/plugin-react-swc", "@tailwindcss/vite"].map(
      (name) => import(pathToFileURL(requireBlog.resolve(name)).href),
    ),
  );
  server = await createServer({
    configFile: false,
    envDir: false,
    root: fileURLToPath(new URL("./fixtures", import.meta.url)),
    cacheDir: resolve(repository, "node_modules/.vite/skills"),
    optimizeDeps: { entries: [fileURLToPath(new URL("./fixtures/skills.html", import.meta.url))] },
    publicDir: resolve(blog, "public"),
    resolve: { alias: { "@": resolve(blog, "src") }, dedupe: ["react", "react-dom"] },
    plugins: [tailwindcss(), react()],
    server: { host: "127.0.0.1", port: 0, fs: { allow: [repository] } },
    logLevel: "error",
  });
  await server.listen();
  origin = `http://127.0.0.1:${server.httpServer.address().port}`;
  browser = await chromium.launch({ executablePath: process.env.PERF_CHROMIUM });
  await mkdir(resolve(repository, "test-results/skills"), { recursive: true });
});

after(async () => {
  await browser?.close();
  await server?.close();
});

for (const width of [320, 390, 1440]) {
  for (const theme of ["light", "dark"]) {
    test(`skills can be read and copied at ${width}px in ${theme}`, async (t) => {
      const page = await browser.newPage({
        viewport: { width, height: 900 },
        colorScheme: theme,
        reducedMotion: "reduce",
        permissions: ["clipboard-read", "clipboard-write"],
      });
      t.after(() => page.close());
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto(`${origin}/skills.html`);
      await expect(page.getByRole("heading", { name: "The skill shelf." })).toBeVisible();
      await page.locator(".skills-scenery img").evaluate((image) => image.decode());
      await page.screenshot({
        path: resolve(repository, `test-results/skills/${width}-${theme}.png`),
      });
      for (const hotspot of await page.locator(".skills-book").all()) {
        const bounds = await hotspot.boundingBox();
        assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width, "desk label fits the crop");
        await hotspot.click();
        await expect(page.getByRole("dialog")).toBeVisible();
        await page.keyboard.press("Escape");
      }

      const open = page.getByRole("button", { name: "Open Write Simply", exact: true }).first();
      await open.focus();
      await page.keyboard.press("Enter");
      const dialog = page.getByRole("dialog", { name: "Write Simply" });
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole("link", { name: "Read the skill" })).toHaveAttribute(
        "href",
        /58981024afd777873c14361f65c631cc9b97d47c/,
      );
      await dialog.getByRole("button", { name: "Copy install command" }).click();
      await expect(dialog.getByRole("status")).toHaveText(
        "Copied. Paste it in your project’s terminal.",
      );
      const clipboard = await page.evaluate(() => navigator.clipboard.readText());
      assert.match(clipboard, /curl -fL/);
      assert.match(clipboard, /\.agents\/skills\/write-simply\/SKILL\.md/);
      await dialog.screenshot({
        path: resolve(repository, `test-results/skills/reader-${width}-${theme}.png`),
      });
      await page.keyboard.press("Escape");
      await expect(dialog).not.toBeVisible();
      await expect(open).toBeFocused();

      await page.getByRole("link", { name: "Plaintext", exact: true }).click();
      await expect(page.getByRole("link", { name: "Plaintext", exact: true })).toHaveAttribute(
        "aria-current",
        "page",
      );
      await expect(page.locator(".skills-scenery")).toHaveCount(0);
      await expect(page.getByRole("heading", { name: "Write Simply" })).toBeVisible();
      await page.screenshot({
        path: resolve(repository, `test-results/skills/plain-${width}-${theme}.png`),
      });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.getByRole("button", { name: "Open Write Simply", exact: true }).click();
      await expect(dialog).toBeVisible();
      await dialog.getByRole("button", { name: "Close skill" }).click();
      await page.getByRole("link", { name: "Scene", exact: true }).click();
      await expect(page.locator(".skills-scenery")).toBeVisible();
      assert.deepEqual(errors, []);
    });
  }
}

test("clipboard denial has an explicit error and a selectable command", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.addInitScript(() => {
    Object.defineProperty(navigator.clipboard, "writeText", {
      value: () => Promise.reject(new Error("Permission denied")),
    });
  });
  await page.goto(`${origin}/skills.html`);
  await page.getByRole("button", { name: "Open Write Simply", exact: true }).first().click();
  await page.getByRole("button", { name: "Copy install command" }).click();
  await expect(page.getByRole("status")).toHaveText(
    "Clipboard unavailable. Select and copy the command below.",
  );
  await expect(page.getByRole("dialog").locator("code")).toContainText("curl -fL");
});

test("the shelf plays Walzer cues on demand and keeps plaintext silent", async (t) => {
  const page = await browser.newPage({ permissions: ["clipboard-read", "clipboard-write"] });
  t.after(() => page.close());
  const played = [];
  await page.exposeFunction("recordShelfCue", (src) => played.push(new URL(src).pathname));
  await page.addInitScript(() => {
    document.addEventListener(
      "playing",
      (event) => window.recordShelfCue(event.target.currentSrc),
      true,
    );
  });
  await page.goto(`${origin}/skills.html`);
  const sound = page.getByRole("button", { name: "Shelf sound" });
  await expect(sound).toHaveAttribute("aria-pressed", "false", { timeout: 2000 });
  const volume = page.getByRole("button", { name: "Open Walzer", exact: true });
  const reader = page.getByRole("dialog", { name: "Walzer" });
  await volume.click();
  await expect(reader).toBeVisible();
  await expect(reader.getByRole("link", { name: "Read the skill" })).toHaveAttribute(
    "href",
    /walzer\/SKILL\.md$/,
  );
  await page.keyboard.press("Escape");
  assert.deepEqual(played, []);

  await sound.click();
  await expect.poll(() => played.at(-1)).toBe("/media/skills/copy.wav");
  await volume.click();
  await expect.poll(() => played.at(-1)).toBe("/media/skills/open.wav");
  await reader.getByRole("button", { name: "Copy install command" }).click();
  await expect.poll(() => played.at(-1)).toBe("/media/skills/copy.wav");
  assert.match(
    await page.evaluate(() => navigator.clipboard.readText()),
    /\.agents\/skills\/walzer\/SKILL\.md/,
  );
  await page.keyboard.press("Escape");
  await expect.poll(() => played.at(-1)).toBe("/media/skills/close.wav");

  await page.reload();
  await expect(sound).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "Plaintext" }).click();
  await expect(sound).toHaveCount(0);
  await volume.click();
  await expect(reader).toBeVisible();
  await reader.getByRole("button", { name: "Copy install command" }).click();
  await page.keyboard.press("Escape");
  assert.equal(played.length, 4);
  await page.reload();
  await page.goBack();
  await expect(page.getByRole("link", { name: "Scene" })).toHaveAttribute("aria-current", "page");
  await sound.click();
  await volume.click();
  await expect(reader).toBeVisible();
  assert.equal(played.length, 4);
});
