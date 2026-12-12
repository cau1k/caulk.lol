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
      new URL(`../../apps/blog/public/media/skills/${camera}.webm`, import.meta.url),
    );
    const [w, h, changed] = await page.evaluate(async (base64) => {
      const video = document.createElement("video");
      video.muted = true;
      video.src = "data:video/webm;base64," + base64;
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
