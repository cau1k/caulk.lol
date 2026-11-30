// Bake the responsive stills and the direct-watch film from the same WebGL renderer
// as the footer. Run with pnpm exec node apps/blog/scripts/terrace.mjs and ffmpeg on PATH.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { copyFile, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { createServer } from "vite";

const root = fileURLToPath(new URL("../", import.meta.url));
const media = join(root, "public/media");
const temp = await mkdtemp(join(tmpdir(), "terrace-render-"));
const files = ["colonnade.webp", "colonnade@2x.webp", "colonnade.mp4"];
const server = await createServer({
  root,
  configFile: false,
  envDir: false,
  cacheDir: join(temp, "vite"),
  optimizeDeps: { entries: [join(root, "src/components/footer/renderer.ts")] },
  server: { host: "127.0.0.1", port: 0 },
  logLevel: "error",
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ executablePath: process.env.PERF_CHROMIUM });
  const page = await browser.newPage({ viewport: { width: 3200, height: 1800 } });
  const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
  await page.route(`${origin}/bake`, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<meta charset="utf-8"><style>*{margin:0}main{position:fixed;inset:0}</style><main></main>',
    }),
  );
  await page.goto(`${origin}/bake`);
  const duration = await page.evaluate(async () => {
    const { loadFooterScene } = await import("/src/components/footer/renderer.ts");
    const host = document.querySelector("main");
    const scene = await loadFooterScene(host, new AbortController().signal);
    const model = host.querySelector("canvas");
    const matte = document.createElement("canvas");
    const context = matte.getContext("2d", { alpha: false });
    window.captureTerrace = (seconds, format) => {
      scene.renderAt(seconds);
      if (format === "webp") return model.toDataURL("image/webp", 0.92);
      if (matte.width !== model.width || matte.height !== model.height) {
        matte.width = model.width;
        matte.height = model.height;
      }
      context.fillStyle = "#0a0b10";
      context.fillRect(0, 0, matte.width, matte.height);
      context.drawImage(model, 0, 0);
      return matte.toDataURL("image/jpeg", 0.97);
    };
    return scene.duration;
  });

  for (const [name, width] of [
    [files[1], 3200],
    [files[0], 1600],
  ]) {
    await sizeCamera(page, width);
    const data = await page.evaluate(() => window.captureTerrace(0, "webp"));
    await writeFile(join(temp, name), decode(data));
  }

  await sizeCamera(page, 960);
  const fps = 24;
  const frames = Math.round(duration * fps);
  async function* film() {
    for (let i = 0; i < frames; i++) {
      yield decode(await page.evaluate((time) => window.captureTerrace(time, "jpeg"), i / fps));
      if (i % (fps * 5) === 0) console.log(`Rendering frame ${i + 1} of ${frames}`);
    }
  }
  const encoder = spawn(
    "ffmpeg",
    [
      "-loglevel",
      "error",
      "-y",
      "-f",
      "image2pipe",
      "-framerate",
      String(fps),
      "-vcodec",
      "mjpeg",
      "-i",
      "pipe:0",
      "-an",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-crf",
      "20",
      "-preset",
      "slow",
      "-movflags",
      "+faststart",
      join(temp, files[2]),
    ],
    { stdio: ["pipe", "ignore", "inherit"] },
  );
  const [[code]] = await Promise.all([
    once(encoder, "close"),
    pipeline(Readable.from(film()), encoder.stdin),
  ]);
  if (code !== 0) throw new Error(`ffmpeg exited with ${code}`);
  await Promise.all(files.map((name) => copyFile(join(temp, name), join(media, name))));
} finally {
  await browser?.close();
  await server.close();
  await rm(temp, { recursive: true, force: true });
}

async function sizeCamera(page, width) {
  await page.setViewportSize({ width, height: (width * 9) / 16 });
  await page.waitForFunction((w) => document.querySelector("main canvas")?.width === w, width);
}

function decode(uri) {
  return Buffer.from(uri.slice(uri.indexOf(",") + 1), "base64");
}
