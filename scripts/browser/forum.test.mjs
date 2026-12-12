// Check the rendered composition separately from the archive interaction suite.
// Both layouts need their own camera, full motion and an accessible still.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { chromium } from "playwright";

test("both Blender cameras play a silent loop and retain visible movement", async (t) => {
  const browser = await chromium.launch({ executablePath: process.env.PERF_CHROMIUM });
  t.after(() => browser.close());
  const page = await browser.newPage();
  for (const camera of ["forum", "forum-tall"]) {
    const bytes = await readFile(
      new URL(`../../apps/blog/public/media/skills/${camera}.mp4`, import.meta.url),
    );
    const [w, h, changed] = await page.evaluate(async (base64) => {
      const video = document.createElement("video");
      video.muted = true;
      video.src = "data:video/mp4;base64," + base64;
      await video.play();
      const canvas = document.createElement("canvas");
      canvas.width = 80;
      canvas.height = 64;
      const ctx = canvas.getContext("2d");
      const sample = () => {
        ctx.drawImage(video, 0, 0, 80, 64);
        return ctx.getImageData(0, 0, 80, 64).data;
      };
      const a = sample();
      video.currentTime = video.duration / 2;
      await new Promise((resolve) => (video.onseeked = resolve));
      const b = sample();
      video.pause();
      return [
        video.videoWidth,
        video.videoHeight,
        a.filter((v, i) => Math.abs(v - b[i]) > 8).length,
      ];
    }, bytes.toString("base64"));
    assert.equal(w > h, camera === "forum");
    assert.ok(changed > 300, `${camera} must visibly move`);
  }
});

test("each tablet has twenty transparent Blender frames", async (t) => {
  const browser = await chromium.launch({ executablePath: process.env.PERF_CHROMIUM });
  t.after(() => browser.close());
  const page = await browser.newPage();
  for (const id of ["write-simply", "walzer"]) {
    const bytes = await readFile(
      new URL(`../../apps/blog/public/media/skills/${id}.webp`, import.meta.url),
    );
    const widths = await page.evaluate(async (base64) => {
      const atlas = new Image();
      atlas.src = "data:image/webp;base64," + base64;
      await atlas.decode();
      const canvas = document.createElement("canvas");
      canvas.width = atlas.width / 5;
      canvas.height = atlas.height / 4;
      const ctx = canvas.getContext("2d");
      return Array.from({ length: 20 }, (_, index) => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(atlas, -(index % 5) * canvas.width, -Math.floor(index / 5) * canvas.height);
        const line = ctx.getImageData(0, canvas.height / 2, canvas.width, 1).data;
        return line.filter((v, i) => i % 4 === 3 && v > 128).length / canvas.width;
      });
    }, bytes.toString("base64"));
    assert.ok(Math.min(...widths) < 0.38);
    assert.ok(widths.at(-1) > 0.87);
  }
});
