import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium, webkit } from "playwright";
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
  browser = await chromium.launch({
    executablePath: process.env.PERF_CHROMIUM,
    args: ["--enable-unsafe-swiftshader"],
  });
  await mkdir(resolve(repository, "test-results/skills"), { recursive: true });
});

after(async () => {
  await browser?.close();
  await server?.close();
});

test("both gifts are closed, three-dimensional meshes in the shipped oracle", async () => {
  const bytes = await readFile(resolve(blog, "public/media/skills/oracle.glb"));
  const gltf = JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)));
  for (const name of ["Quill", "Kithara"]) {
    const pivot = gltf.nodes.find((node) => node.name === name);
    assert.ok(pivot, name);
    const pieces = pivot.children.flatMap((i) => gltf.meshes[gltf.nodes[i].mesh].primitives);
    const positions = pieces.map((piece) => gltf.accessors[piece.attributes.POSITION]);
    assert.ok(
      positions.some(({ min, max }) => max[2] - min[2] > 0.19),
      name + " has depth",
    );
  }
});

// Observe the real decoded buffers entering the audio graph, including loops.
async function observeSound(page, played) {
  await page.exposeFunction("recordShelfCue", (url, loop) => {
    played.push({ cue: new URL(url).pathname.split("/").pop(), loop });
  });
  await page.addInitScript(() => {
    const urls = new WeakMap();
    const read = Response.prototype.arrayBuffer;
    Response.prototype.arrayBuffer = async function () {
      const bytes = await read.call(this);
      urls.set(bytes, this.url);
      return bytes;
    };
    const decode = BaseAudioContext.prototype.decodeAudioData;
    BaseAudioContext.prototype.decodeAudioData = async function (bytes) {
      const buffer = await decode.call(this, bytes);
      urls.set(buffer, urls.get(bytes));
      return buffer;
    };
    const connect = AudioNode.prototype.connect;
    const outputs = new WeakMap();
    AudioNode.prototype.connect = function (destination, ...args) {
      outputs.set(this, destination);
      return connect.call(this, destination, ...args);
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      start.apply(this, args);
      if (this.loop) {
        window.templeBed = { gain: outputs.get(this).gain, context: this.context };
      }
      if (/\/(audet|iterum|satis)\.wav$/.test(urls.get(this.buffer))) {
        window.jupiterSpeaking = true;
        this.addEventListener("ended", () => {
          window.jupiterSpeaking = false;
        });
      }
      window.recordShelfCue(urls.get(this.buffer), this.loop);
    };
  });
}

// The temple is an optional encounter in the archive. Test it through the same
// shortcut as a visitor, with the old sound preference explicitly off.
async function enterTemple(page) {
  await page.addInitScript(() => localStorage.setItem("caulk-shelf-sound", "off"));
  await page.goto(`${origin}/skills.html`);
  const philosopher = page.getByRole("button", { name: "Consult the philosopher" });
  for (let i = 0; i < 3; i++) await philosopher.click();
  await page.getByRole("button", { name: "Enter storm temple" }).click();
}

test("the books are in the room, with quiet, reversible responses before a click", async (t) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  t.after(() => page.close());
  const played = [];
  await observeSound(page, played);
  await page.goto(`${origin}/skills.html`);
  const first = page.getByRole("button", { name: "Open Write Simply" });
  const second = page.getByRole("button", { name: "Open Walzer" });
  await expect(first).toBeVisible();
  await expect(second).toBeVisible();
  await expect(page.locator("[data-note], .archive-instrument")).toHaveCount(0);
  const film = page.locator(".archive video");
  await expect.poll(() => film.evaluate((el) => el.currentTime)).toBeGreaterThan(0);
  await page.keyboard.press("1");
  const before = await first.boundingBox();
  await first.hover();
  const pose = () => page.locator(".archive-thinker").evaluate((el) => Number(el.dataset.pose));
  await expect.poll(pose).toBeLessThan(-4);
  await expect.poll(() => first.getAttribute("data-binding")).toBe("open");
  assert.deepEqual(await first.boundingBox(), before);
  await second.hover();
  await expect.poll(pose).toBeGreaterThan(4);
  await expect.poll(() => first.getAttribute("data-binding")).toBe("closed");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  assert.deepEqual(played, []);
  await page.getByRole("button", { name: "Controls", exact: true }).click();
  await expect(film).toHaveJSProperty("paused", true);
  await page.keyboard.press("Escape");
  await expect(film).toHaveJSProperty("paused", false);
  await page.getByRole("button", { name: "Sound the west brazier" }).click();
  await expect.poll(() => played.some(({ cue }) => cue === "harp.wav")).toBe(true);
  const sound = page.getByRole("button", { name: "Shelf sound" });
  await sound.click();
  await expect(sound).toHaveAttribute("aria-pressed", "false");
  const muted = played.length;
  await page.getByRole("button", { name: "Call shooting stars" }).click();
  assert.equal(played.length, muted);
  await page.reload();
  await expect(sound).toHaveAttribute("aria-pressed", "false");
});

test("the Roman forum uses the storm temple's pixel grid and grain", async (t) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  t.after(() => page.close());
  // A stalled decoder can report HAVE_ENOUGH_DATA and 'playing' before
  // providing a frame. Hold the clock there and check the poster stays up.
  await page.addInitScript(() => {
    Object.defineProperty(HTMLVideoElement.prototype, "currentTime", {
      configurable: true,
      get: () => 0,
    });
  });
  await page.goto(`${origin}/skills.html`);
  const film = page.locator(".archive-film[data-ready]");
  await page.waitForFunction(() => {
    const movie = document.querySelector(".archive video");
    return (
      movie?.getVideoPlaybackQuality().totalVideoFrames > 5 &&
      document.querySelector(".archive-thinker")?.dataset.pose
    );
  });
  await expect(film).toHaveCount(0, { timeout: 600 });
  await page.evaluate(() => delete HTMLVideoElement.prototype.currentTime);
  await film.waitFor();
  const screen = film.locator(".archive-screen");
  await expect(screen).toHaveJSProperty("width", 720);
  await expect(screen).toHaveJSProperty("height", 450);
  await expect(screen).toHaveCSS("image-rendering", "pixelated");
  // Sample both flames on the composited frame, outside the actor and sky.
  const lit = () =>
    screen.evaluate(
      (output) =>
        new Promise((resolve) => {
          requestAnimationFrame(() => {
            const frame = document.createElement("canvas");
            frame.width = 720;
            frame.height = 450;
            const ctx = frame.getContext("2d");
            ctx.drawImage(output, 0, 0);
            const fires = [137, 583].map((x) => {
              const rgba = ctx.getImageData(x - 28, 174, 56, 58).data;
              return rgba.filter((value, i) => i % 4 === 0 && value > 185).length;
            });
            resolve(Math.min(...fires));
          });
        }),
    );
  await expect.poll(lit).toBeGreaterThan(180);

  const lines = await page.locator(".archive").evaluate((node) => {
    const grain = getComputedStyle(node, "::after");
    return [grain.opacity, grain.backgroundImage];
  });
  assert.equal(lines[0], "0.35");
  assert.match(lines[1], /2px, .*3px/);
});

test("denying the forum a WebGL context keeps the books readable", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const open = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, options) {
      if (kind === "webgl2") {
        window.denied = true;
        return null;
      }
      return open.call(this, kind, options);
    };
  });
  await page.goto(`${origin}/skills.html`);
  await page.waitForFunction(() => window.denied);
  await expect(page.locator(".archive picture img")).toBeVisible({ timeout: 2000 });
  await page.getByRole("button", { name: "Open Write Simply" }).click({ timeout: 3000 });
  await expect(page.getByRole("dialog")).toBeVisible();
  assert.deepEqual(errors, []);
});

test("the Thinker's shoulder follows his turn while his elbow stays planted", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.goto(`${origin}/skills.html?view=plain`);
  // Freeze the breath, wind and finger clocks. Sample the composited
  // actor so a moving shoulder in Blender cannot be lost in the player.
  const frames = await page.evaluate(async (url) => {
    const { performancePlate } = await import(url);
    const atlas = new Image();
    atlas.src = "/media/skills/orator.webp";
    await atlas.decode();
    const canvas = document.createElement("canvas");
    const paint = performancePlate(canvas, atlas);
    const ctx = canvas.getContext("2d");
    return [0, 10, 20, 30, 40].map((pose) => {
      paint(true, pose, 0, 0, 0, 0);
      const data = ctx.getImageData(0, 0, 660, 620).data;
      // The edge of the mantle outlines the near shoulder. Trace the
      // opposite edge of the negative space directly under the upper arm.
      function edge(top, left, width, channel = 3) {
        return (
          Array.from({ length: width }, (_, i) => {
            let y = top;
            while (y < 620 && data[4 * (660 * y + left + i) + channel] < 128) y++;
            return y;
          }).reduce((a, b) => a + b, 0) / width
        );
      }
      // The biceps now cross y=380 on the way up. Start in the opening
      // between arm and knee, then follow the lit edge of the free thigh.
      return {
        shoulder: edge(60, 145, 130),
        knee: edge(394, 334, 9),
        thigh: edge(436, 324, 24, 0),
      };
    });
  }, `/@fs/${blog}/src/components/skills/archive/performance.ts`);
  const lift = frames.map((frame) => frames[0].shoulder - frame.shoulder);
  assert.ok(lift[4] > 10 && lift[4] < 46, `shoulder travel of ${lift} pixels`);
  assert.ok(lift[1] < lift[2] && lift[2] < lift[3] && lift[3] < lift[4]);
  assert.ok(frames.every((frame) => Math.abs(frame.knee - frames[0].knee) < 2));
  const shift = frames[0].thigh - frames[4].thigh;
  assert.ok(shift > 2 && shift < 10, `free thigh moved ${shift} pixels`);
});

test("the Thinker lifts his head from his hand and only speaks one Latin line at a time", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  const played = [];
  await observeSound(page, played);
  await page.goto(`${origin}/skills.html`);
  await page.locator(".archive-film[data-ready]").waitFor();
  const figure = page.locator(".archive-thinker");
  const consult = page.getByRole("button", { name: "Consult the philosopher" });
  await consult.click();
  await consult.click();
  // The highest point of the resting laurel is at y=91. Measure real alpha
  // above that silhouette, independent of the movie and speech caption.
  const lifted = () =>
    figure.evaluate((canvas) => {
      const pixels = canvas.getContext("2d").getImageData(310, 0, 240, 70);
      return pixels.data.filter((value, i) => i % 4 === 3 && value > 180).length;
    });
  await expect.poll(lifted).toBeGreaterThan(240);
  const voice = () => played.filter(({ cue }) => cue.endsWith(".mp3") && cue !== "library.mp3");
  await expect.poll(voice).toEqual([{ cue: "solium.mp3", loop: false }]);
  await expect(page.locator(".archive-message [lang=la]")).toHaveText("Solium? Iam sedeō.");
  await expect.poll(() => figure.evaluate((el) => Number(el.dataset.jaw))).toBeGreaterThan(0.15);
  await page.keyboard.press("m");
  await expect.poll(() => figure.evaluate((el) => Number(el.dataset.jaw))).toBe(0);
  await consult.click();
  await expect(page.getByRole("button", { name: "Enter storm temple" })).toBeVisible();
  assert.equal(voice().length, 1);
  // A second target can take focus while he finishes his sentence. The
  // moon sits beyond the talking poses on the same Blender strip.
  await page.getByRole("button", { name: "Call shooting stars" }).click();
  await expect(page.locator(".archive-message")).toBeEmpty({ timeout: 7000 });
  await expect.poll(() => figure.evaluate((el) => Number(el.dataset.pose))).toBeGreaterThan(103);
  // Project the highest solid pixel of the raised laurel through the
  // landscape gate in forum.frag. The title must leave him headroom.
  const crown = await figure.evaluate((canvas) => {
    const { width, height } = canvas;
    const { data } = canvas.getContext("2d").getImageData(0, 0, width, height);
    const first = data.findIndex((alpha, i) => i % 4 === 3 && alpha > 180);
    const row = Math.floor(first / (width * 4));
    const screen = document.querySelector(".archive-screen").getBoundingClientRect();
    return screen.top + screen.height * (0.04 + (0.62 * row) / height);
  });
  const title = await page.getByRole("heading", { name: "The Skill Archive" }).boundingBox();
  assert.ok(title.y + title.height < crown, "The raised laurel overlaps the title");
});

test("the philosopher remembers the moon, even with motion disabled", async (t) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
    hasTouch: true,
  });
  t.after(() => page.close());
  const played = [];
  await observeSound(page, played);
  await page.goto(`${origin}/skills.html`);
  const consult = page.getByRole("button", { name: "Consult the philosopher" });
  const caption = page.locator(".archive-message");
  await consult.tap();
  await expect(caption).toContainText("A throne? I’m already sitting.");
  await expect.poll(() => played.some(({ cue }) => cue === "solium.mp3")).toBe(true);
  await page.getByRole("button", { name: "Call shooting stars" }).tap();
  await expect(caption).toBeEmpty({ timeout: 7000 });
  await consult.focus();
  await page.keyboard.press("Enter");
  await expect(caption).toContainText("Lūna meliōrēs rēgēs vīdit.");
  await expect.poll(() => played.some(({ cue }) => cue === "luna.mp3")).toBe(true);
  await expect(page.locator(".archive canvas, .archive video")).toHaveCount(0);
  await page.getByRole("button", { name: "Open Walzer" }).tap();
  await expect(caption).toBeEmpty();
  await page.getByRole("button", { name: "Close skill" }).tap();
  await page.keyboard.press("m");
  const last = played.length;
  await consult.tap();
  await expect(caption).toContainText("Vidē quem rēx exspectet.");
  assert.equal(played.length, last);
});

test("the Thinker breathes and the hem and clouds move even with a still pointer", async (t) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  t.after(() => page.close());
  const played = [];
  await observeSound(page, played);
  await page.goto(`${origin}/skills.html`);
  await page.locator(".archive-film[data-ready]").waitFor();
  // Sample the actual plates, away from the moving head and the movie below.
  const sample = () =>
    page.evaluate(() => {
      function pixels(selector, x, y, w, h) {
        const canvas = document.querySelector(selector);
        const data = canvas.getContext("2d").getImageData(x, y, w, h).data;
        return data.reduce((sum, channel) => sum + channel, 0);
      }
      return [
        pixels(".archive-thinker", 264, 198, 64, 92),
        pixels(".archive-thinker", 20, 431, 136, 120),
        pixels(".archive-clouds", 0, 0, 250, 128),
      ];
    });
  await expect(page.locator(".archive-thinker")).toHaveJSProperty("height", 620);
  const start = await sample();
  assert.ok(start.every((value) => value > 0));
  await expect
    .poll(async () => (await sample()).every((value, i) => value !== start[i]))
    .toBe(true);
  await page.keyboard.press("?");
  await expect(page.locator(".archive video")).toHaveJSProperty("paused", true);
  const stopped = await sample();
  await page.waitForTimeout(350);
  assert.deepEqual(await sample(), stopped);
  await page.keyboard.press("Escape");
  await expect
    .poll(async () => (await sample()).every((value, i) => value !== stopped[i]))
    .toBe(true);
  const sky = page.getByRole("button", { name: "Part the west clouds" });
  await sky.focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => played.some(({ cue }) => cue === "wisp.wav")).toBe(true);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".archive canvas, .archive video, .archive-sky")).toHaveCount(0);
});

test("leaving a book in the first frame cancels the pending page turn", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.goto(`${origin}/skills.html`);
  const first = page.locator(".archive-book").first();
  await page.locator(".archive-film[data-ready]").waitFor();
  // A fast crossing or focus restoration can enter and leave in the same
  // frame. Deliver the exit before the browser advances the animation clock.
  await first.evaluate(
    (book) =>
      new Promise((resolve) => {
        const observer = new MutationObserver(() => {
          if (book.dataset.binding !== "opening") return;
          observer.disconnect();
          book.dispatchEvent(
            new PointerEvent("pointerout", { bubbles: true, pointerType: "mouse" }),
          );
          resolve();
        });
        observer.observe(book, { attributes: true, attributeFilter: ["data-binding"] });
        book.dispatchEvent(
          new PointerEvent("pointerover", { bubbles: true, pointerType: "mouse" }),
        );
      }),
  );
  await expect(first).toHaveAttribute("data-binding", "closed");
  const actualCover = () =>
    first.locator(".archive-binding").evaluate((el) => {
      const [action] = el.getAnimations();
      return action.currentTime === 0 && action.playState !== "running";
    });
  await expect.poll(actualCover, { timeout: 2000 }).toBe(true);
});

test("the shelf accepts the next book as soon as the reader closes", async (t) => {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  t.after(() => page.close());
  await page.goto(`${origin}/skills.html`);
  await page.getByRole("button", { name: "Open Walzer" }).click();
  // The browser restores focus immediately, then queues a separate close
  // event. Make the next selection before that event can run.
  await page.getByRole("dialog", { name: "Walzer" }).evaluate((dialog) => {
    dialog.close();
    document.querySelector(".archive-book").click();
  });
  await expect(page.getByRole("dialog", { name: "Write Simply" })).toBeVisible();
});

test("clicking a volume brings its manuscript forward, with turnable, selectable leaves", async (t) => {
  const page = await browser.newPage({ viewport: { width: 1320, height: 840 } });
  t.after(() => page.close());
  const sections = Array.from(
    { length: 18 },
    (_, i) =>
      `## Chapter ${i + 1}\n\nAn *illuminated* word and some **real instructions**. Let the reader turn the leaf and follow the thread.`,
  );
  await page.route("**/write-simply-skill.md", (route) =>
    route.fulfill({
      headers: { "access-control-allow-origin": "*" },
      contentType: "text/plain",
      body: [
        "---\nname: hidden-metadata\n---",
        ...sections,
        "[Colophon](https://example.com/)",
      ].join("\n\n"),
    }),
  );
  await page.goto(`${origin}/skills.html`);
  const book = page.getByRole("button", { name: "Open Write Simply" });
  await book.hover();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await book.click();
  const reader = page.getByRole("dialog", { name: "Write Simply" });
  const spread = reader.locator(".folio");
  await expect(spread).toBeVisible();
  await expect(reader.locator(".manuscript")).not.toContainText("hidden-metadata");
  await expect(reader.getByText("Chapter 1", { exact: true })).toBeInViewport();
  await expect.poll(async () => (await spread.boundingBox()).width).toBeGreaterThan(900);
  const colophon = reader.getByRole("link", { name: "Colophon" });
  await expect(colophon).toHaveJSProperty("tabIndex", -1);
  const next = reader.getByRole("button", { name: "Next page", exact: true });
  await next.click();
  await expect(reader.getByText("Chapter 1", { exact: true })).not.toBeInViewport();
  await expect(reader.getByRole("button", { name: "Previous page" })).toBeEnabled();
  await page.keyboard.press("PageUp");
  await expect(reader.getByText("Chapter 1", { exact: true })).toBeInViewport();
  for (let i = 0; i < 16 && (await next.isEnabled()); i++) await next.click();
  await expect(reader.getByText("Chapter 18")).toBeInViewport();
  await expect(next).toBeDisabled();
  await expect(colophon).toHaveJSProperty("tabIndex", 0);
  await page.keyboard.press("PageUp");
  await expect(next).toBeEnabled();
  await page.keyboard.press("Escape");
  await expect(book).toBeFocused();
});

test("turn pages, try both skills, unlock the temple and return", async (t) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  t.after(() => page.close());
  await page.goto(`${origin}/skills.html`);
  await expect(page.locator(".archive-thinker")).toBeVisible();
  await page.keyboard.press("?");
  await expect(page.getByRole("dialog", { name: "Controls" })).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Open Write Simply" }).tap();
  const reader = page.getByRole("dialog");
  await reader.getByRole("button", { name: "Simplify sentence" }).tap();
  await expect(reader.getByText("We need more time.")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("dialog", { name: "Walzer" })).toBeVisible();
  await reader.getByRole("button", { name: "Play glass" }).tap();
  const cdp = await page.context().newCDPSession(page);
  for (const x of [60, 110, 170, 240, 305]) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: x === 60 ? "touchStart" : "touchMove",
      touchPoints: [{ x, y: 280 }],
    });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect(page.getByRole("dialog", { name: "Write Simply" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Open Write Simply" })).toBeFocused();
  await page.getByRole("button", { name: "Enter storm temple" }).tap();
  await expect(page.locator(".oracle")).toBeVisible();
  await page.getByRole("button", { name: "Back to archive" }).tap();
  await expect(page.getByRole("button", { name: "Open Walzer" })).toBeVisible();
});

test("Jupiter moves before input and summons both playable skill cards", async (t) => {
  const page = await browser.newPage({ viewport: { width: 960, height: 700 } });
  t.after(() => page.close());
  await enterTemple(page);
  const stage = page.getByRole("region", { name: "Jupiter’s oracle" });
  await expect(stage).toBeVisible({ timeout: 3000 });
  const actor = stage.locator("canvas[data-actor]");
  await expect(actor).toBeVisible({ timeout: 20_000 });
  // Sample the region occupied by the mask, away from the interface.
  const { x, y, width, height } = await actor.boundingBox();
  const clip = {
    x: x + width * 0.44,
    y: y + height * 0.2,
    width: width * 0.12,
    height: height * 0.15,
  };
  const initial = await page.screenshot({ clip });
  await expect.poll(async () => (await page.screenshot({ clip })).equals(initial)).toBe(false);
  await stage.getByRole("button", { name: "Approach Jupiter" }).click();
  await expect(stage).toHaveAttribute("data-phase", "summon");
  await expect(stage.getByRole("button", { name: "Open Write Simply" })).toBeVisible();
  await stage.getByRole("button", { name: "Call lightning" }).click();
  const walzer = stage.getByRole("button", { name: "Open Walzer" });
  await walzer.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Walzer" })).toBeVisible();
  await page.keyboard.press("Escape");
  await stage.getByRole("button", { name: "Replay encounter" }).click();
  await expect(stage.getByRole("button", { name: "Approach Jupiter" })).toBeVisible();
});

test("ground taps cast thunder and the orbiting icons discharge before opening", async (t) => {
  const page = await browser.newPage({ viewport: { width: 900, height: 690 }, hasTouch: true });
  t.after(() => page.close());
  const cues = [];
  await observeSound(page, cues);
  await enterTemple(page);
  const stage = page.getByRole("region", { name: "Jupiter’s oracle" });
  await expect(stage.locator("canvas")).toBeVisible({ timeout: 20_000 });
  // A relic can cross the empty space between the brand and the view switch.
  assert.equal(
    await page.evaluate(() =>
      document
        .elementFromPoint(innerWidth * 0.47, 25)
        ?.closest("button")
        ?.getAttribute("aria-label"),
    ),
    "Cast lightning on the scene",
  );
  await page.getByRole("button", { name: "Shelf sound" }).tap();
  await stage
    .getByRole("button", { name: "Cast lightning on the scene" })
    .tap({ position: { x: 122, y: 225 } });
  await expect.poll(() => cues.some(({ cue }) => cue === "thunder.wav")).toBe(true);
  await stage.getByRole("button", { name: "Skip intro" }).tap();
  const icon = stage.getByRole("button", { name: "Open Walzer" });
  await expect(icon).toHaveText("");
  await expect(icon.locator("img")).toBeHidden();
  const start = await icon.boundingBox();
  assert.ok(start.width >= 44 && start.width <= 90);
  await expect
    .poll(async () => Math.abs((await icon.boundingBox()).x - start.x))
    .toBeGreaterThan(8);
  // Keyboard focus pins the moving relic. A touch sent across a slow browser
  // connection can otherwise arrive long after it left the measured point.
  await stage.getByRole("button", { name: "Open Write Simply" }).focus();
  await page.keyboard.press("Tab");
  await expect(icon).toBeFocused();
  // On a software renderer, the 860 ms discharge may finish before tap()
  // returns. Capture it in the page, including whether the reader was open.
  await stage.evaluate((node) => {
    const observer = new MutationObserver(() => {
      if (!node.dataset.invoking) return;
      window.discharge = [node.dataset.invoking, Boolean(document.querySelector("dialog[open]"))];
      observer.disconnect();
    });
    observer.observe(node, { attributeFilter: ["data-invoking"] });
  });
  await icon.tap();
  await expect(page.getByRole("dialog", { name: "Walzer" })).toBeVisible({ timeout: 20_000 });
  assert.deepEqual(await page.evaluate(() => window.discharge), ["walzer", false]);
  assert.equal(
    cues.filter(({ cue }) => cue === "thunder.wav").length,
    1,
    "only the ground tap strikes",
  );
  // Native close events are queued. A second tap can arrive before React sees that event.
  await page.evaluate(() => {
    document.querySelector("dialog").close();
    document.querySelector('button[aria-label="Open Write Simply"]').click();
  });
  await expect(page.getByRole("dialog", { name: "Write Simply" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(stage.getByRole("button", { name: "Open Write Simply" })).toBeFocused();
});

for (const reduced of [false, true]) {
  test(`Jupiter answers a direct hit in Latin with reduced motion ${reduced}`, async (t) => {
    const page = await browser.newPage({
      viewport: reduced ? { width: 390, height: 844 } : { width: 900, height: 690 },
      reducedMotion: reduced ? "reduce" : "no-preference",
      hasTouch: true,
    });
    t.after(() => page.close());
    const cues = [];
    const replies = () => cues.filter(({ cue }) => /^(audet|iterum|satis)\.wav$/.test(cue));
    await observeSound(page, cues);
    await enterTemple(page);
    const stage = page.locator(".oracle");
    if (!reduced) await expect(stage.locator("canvas")).toBeVisible({ timeout: 20_000 });
    await page.getByRole("button", { name: "Shelf sound" }).tap();
    await expect.poll(() => cues.some(({ loop }) => loop)).toBe(true);
    if (!reduced)
      await expect
        .poll(() => cues.some(({ cue }) => cue === "distant.wav"), { timeout: 15_000 })
        .toBe(true);
    const { x, y, width, height } = await stage.boundingBox();
    const cast = (u, v) => page.touchscreen.tap(x + width * u, y + height * v);
    await cast(0.09, 0.44);
    await expect.poll(() => cues.some(({ cue }) => cue === "thunder.wav")).toBe(true);
    assert.equal(replies().length, 0);
    await cast(0.5, 0.44);
    await expect.poll(() => replies().length).toBe(1);
    // Dispatch a second cast in the same task while the first line is playing.
    await stage.locator(".oracle-field").evaluate((button) => button.click());
    assert.equal(replies().length, 1);
    await page.getByRole("button", { name: "Skip intro" }).tap();
    const command = page.getByRole("button", { name: "Call lightning" });
    await page.waitForFunction(() => !window.jupiterSpeaking);
    assert.equal(replies().length, 1, "rapid casts let the current words finish");
    await command.press("Enter");
    await expect.poll(() => replies().length).toBe(2);
    assert.notEqual(replies()[0].cue, replies()[1].cue);
  });
}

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
      await expect(page.getByRole("heading", { name: "The Skill Archive" })).toBeVisible();
      await page.locator(".archive-art img").evaluate((image) => image.decode());
      await page.screenshot({
        path: resolve(repository, `test-results/skills/${width}-${theme}.png`),
      });
      await expect(page.locator(".archive canvas")).toHaveCount(0);
      await expect(page.locator(".archive video")).toHaveCount(0);

      const cards = page.locator(".archive-book");
      await expect(cards).toHaveCount(2);
      for (const hotspot of await cards.all()) {
        const bounds = await hotspot.boundingBox();
        assert.ok(
          bounds.x >= 0 && bounds.x + bounds.width <= width,
          "skill card fits the viewport",
        );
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
      await expect(page.locator(".archive")).toHaveCount(0);
      await expect(page.getByRole("heading", { name: "Write Simply" })).toBeVisible();
      await page.screenshot({
        path: resolve(repository, `test-results/skills/plain-${width}-${theme}.png`),
      });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.getByRole("button", { name: "Open Write Simply", exact: true }).click();
      await expect(dialog).toBeVisible();
      await dialog.getByRole("button", { name: "Close skill" }).click();
      await page.getByRole("link", { name: "Scene", exact: true }).click();
      await expect(page.locator(".archive")).toBeVisible();
      assert.deepEqual(errors, []);
    });
  }
}

test("clipboard denial has an explicit error and a selectable command", async (t) => {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  t.after(() => page.close());
  await page.addInitScript(() => {
    Object.defineProperty(navigator.clipboard, "writeText", {
      value: () => Promise.reject(new Error("Permission denied")),
    });
  });
  await page.goto(`${origin}/skills.html`);

  await page.getByRole("button", { name: "Open Write Simply", exact: true }).click();
  await page.getByRole("button", { name: "Copy install command" }).click();
  await expect(page.getByRole("dialog").getByRole("status")).toHaveText(
    "Clipboard unavailable. Select and copy the command below.",
  );
  await expect(page.getByRole("dialog").locator(".skill-install code")).toContainText("curl -fL");
});

test("the shelf plays Walzer cues on demand and keeps plaintext silent", async (t) => {
  const page = await browser.newPage({
    permissions: ["clipboard-read", "clipboard-write"],
    reducedMotion: "reduce",
  });
  t.after(() => page.close());
  const played = [];
  await page.addInitScript(() => {
    if (!localStorage.getItem("caulk-shelf-sound"))
      localStorage.setItem("caulk-shelf-sound", "off");
  });
  await observeSound(page, played);
  const roomLevel = () => page.evaluate(() => window.templeBed.gain.value);
  const cues = () => played.filter((entry) => !entry.loop).map((entry) => entry.cue);
  const beds = () => played.filter((entry) => entry.loop);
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
  await expect.poll(() => beds()).toEqual([{ cue: "library.mp3", loop: true }]);
  await expect.poll(() => cues().at(-1)).toBe("copy.wav");
  const fullVolume = await roomLevel();
  await volume.click();
  await expect.poll(() => cues().at(-1)).toBe("open.wav");
  await expect.poll(roomLevel).toBeLessThan(fullVolume * 0.6);
  await reader.getByRole("button", { name: "Copy install command" }).click();
  await expect.poll(() => cues().at(-1)).toBe("copy.wav");
  assert.match(
    await page.evaluate(() => navigator.clipboard.readText()),
    /\.agents\/skills\/walzer\/SKILL\.md/,
  );
  await page.keyboard.press("Escape");
  await expect.poll(() => cues().at(-1)).toBe("close.wav");

  await expect.poll(roomLevel).toBeGreaterThan(fullVolume * 0.9);
  assert.equal(beds().length, 1, "same loop survives reading and return");
  await page.reload();
  await expect(sound).toHaveAttribute("aria-pressed", "true");
  const beforePlain = cues().length;
  await page.getByRole("link", { name: "Plaintext" }).click();
  await expect(sound).toHaveCount(0);
  await volume.click();
  await expect(reader).toBeVisible();
  await reader.getByRole("button", { name: "Copy install command" }).click();
  await page.keyboard.press("Escape");
  assert.equal(cues().length, beforePlain);
  await page.reload();
  await page.goBack();
  await expect(page.locator(".archive")).toBeVisible();
  await page.getByRole("button", { name: "Consult the philosopher" }).click();
  await expect.poll(() => cues().at(-1)).toBe("solium.mp3");
  await expect.poll(() => beds().length).toBe(2);
  await sound.click();
  await volume.click();
  await expect(reader).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.templeBed.context.state)).toBe("suspended");
});

test("WebKit can open a book and turn the reader in landscape", async (t) => {
  // On Linux, liborc's JIT can SIGBUS when GStreamer creates the audio ring
  // buffer. Use its compiled routines for this process. Web Audio stays live.
  const safari = await webkit.launch({ env: { ...process.env, ORC_CODE: "backup" } });
  t.after(() => safari.close());
  const page = await safari.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true });
  const played = [];
  await observeSound(page, played);
  const tap = (name) => page.getByRole("button", { name, exact: true }).tap();
  // The deployed static host serves the complete file even to byte-range
  // requests. WebKit can fire 'playing' and still stall on frame zero.
  // Observe the real transfer. Sending a second copy of the full-resolution
  // movie through the automation protocol competes with decoding on CI.
  const responses = [];
  page.on("response", (response) => {
    if (response.url().endsWith("/media/skills/forum.mp4"))
      responses.push([response.request().resourceType(), response.status()]);
  });
  await page.goto(`${origin}/skills.html`);
  // Allow the same cold-start budget as the temple. A media error should
  // fail directly instead of surfacing as a timeout with no explanation.
  await page.waitForFunction(
    () => {
      const video = document.querySelector(".archive video");
      if (video?.error) throw new Error(`Media error ${video.error.code}: ${video.error.message}`);
      return video?.currentTime > 0.05;
    },
    undefined,
    { timeout: 20_000, polling: 150 },
  );
  assert.deepEqual(responses, [["fetch", 200]]);
  await tap("Call shooting stars");
  await tap("Sound the west brazier");
  await tap("Change the light");
  await expect.poll(() => played.some(({ cue }) => cue === "harp.wav")).toBe(true);
  await tap("Open Write Simply");
  await tap("Simplify sentence");
  await tap("Next skill");
  await tap("Play glass");
  await tap("Close skill");
  await expect(page.getByRole("button", { name: "Open Walzer" })).toBeFocused();
});

test("the philosopher, moon and braziers stay reachable around the books", async (t) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  t.after(() => page.close());
  await page.goto(`${origin}/skills.html`);
  const film = page.locator(".archive video");
  await expect.poll(() => film.evaluate((el) => el.currentTime)).toBeGreaterThan(0);

  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [768, 1024],
    [920, 1000],
    [844, 390],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(() => film.evaluate((el) => Math.sign(el.videoWidth - el.videoHeight)))
      .toBe(width / height <= 0.9 ? -1 : 1);
    // Locator.click can find a free corner even if the center is covered.
    const misses = await page.locator(".archive-art button, .archive-book").evaluateAll((buttons) =>
      buttons
        .filter((btn) => {
          const rect = btn.getBoundingClientRect();
          return (
            document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2) !== btn
          );
        })
        .map((btn) => btn.ariaLabel),
    );
    assert.deepEqual(misses, [], `covered targets at ${width} x ${height}`);
  }
});

test("a longer shelf scrolls at reading size and follows keyboard focus", async (t) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  t.after(() => page.close());
  await page.goto(`${origin}/skills.html?collection=long`);
  const books = page.locator(".archive-book");
  await expect(books).toHaveCount(12);
  assert.ok((await books.first().boundingBox()).width > 110);
  await page.getByRole("button", { name: "More books" }).click();
  await expect(page.getByRole("button", { name: "Previous books" })).toBeVisible();
  await books.first().focus();
  await page.keyboard.press("ArrowLeft");
  await expect(books.last()).toBeFocused();
  await expect(books.last()).toBeInViewport({ ratio: 0.95 });
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Volume 12" })).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Escape");
  await expect(books.first()).toBeFocused();
  await expect(books.first()).toBeInViewport({ ratio: 0.95 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
});
