// Check the rendered composition separately from the archive interaction suite.
// Both layouts need their own camera, full motion and an accessible still.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { chromium } from "playwright";

test("moonlit mist stays translucent throughout the Blender loop", async (t) => {
  const browser = await chromium.launch({ executablePath: process.env.PERF_CHROMIUM });
  t.after(() => browser.close());
  const page = await browser.newPage();
  const atlas = await readFile(
    new URL("../../apps/blog/public/media/skills/cloud.webp", import.meta.url),
  );
  const exposures = await page.evaluate(async (base64) => {
    const image = new Image();
    image.src = "data:image/webp;base64," + base64;
    await image.decode();
    // The sky pass is additive. Measure the green channel before grain,
    // at the resolution where the mist is actually composited.
    const canvas = document.createElement("canvas");
    canvas.width = 224;
    canvas.height = 96;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    return Array.from({ length: 40 }, (_, frame) => {
      ctx.drawImage(image, (frame % 8) * 448, Math.floor(frame / 8) * 192, 448, 192, 0, 0, 224, 96);
      const pixels = ctx.getImageData(0, 0, 224, 96).data;
      const green = pixels.filter((_, i) => i % 4 === 1);
      return green.reduce((sum, value) => sum + value, 0) / green.length;
    });
  }, atlas.toString("base64"));
  assert.ok(Math.min(...exposures) > 4, "the mist never disappears");
  assert.ok(Math.max(...exposures) < 28, "the mist never fills in like a solid cloud");
});

test("a full Blender inhale barely lifts the Thinker's shoulder", async (t) => {
  const browser = await chromium.launch({ executablePath: process.env.PERF_CHROMIUM });
  t.after(() => browser.close());
  const page = await browser.newPage();
  const atlas = await readFile(
    new URL("../../apps/blog/public/media/skills/orator.webp", import.meta.url),
  );
  const lifts = await page.evaluate(async (base64) => {
    const image = new Image();
    image.src = "data:image/webp;base64," + base64;
    await image.decode();
    // Frames 157–213 in plates.py. Trace the opaque top edge of the
    // shoulder, away from the neck and the moving lower edge of the wool.
    const canvas = document.createElement("canvas");
    canvas.width = 208;
    canvas.height = 208;
    const ctx = canvas.getContext("2d");
    function edge(column, depth) {
      ctx.clearRect(0, 0, 208, 208);
      ctx.drawImage(image, column * 208, 2328 + depth * 208, 208, 208, 0, 0, 208, 208);
      const pixels = ctx.getImageData(64, 0, 110, 208).data;
      return Array.from({ length: 110 }, (_, x) => {
        let y = 0;
        while (y < 208 && pixels[4 * (y * 110 + x) + 3] < 128) y++;
        return y;
      });
    }
    // Compare the same breath with his chin down and facing the reader.
    return [2, 18].map((column) => {
      const rest = edge(column, 0);
      return edge(column, 2).reduce((sum, y, x) => sum + rest[x] - y, 0) / rest.length;
    });
  }, atlas.toString("base64"));
  assert.ok(
    lifts.every((lift) => lift > 1 && lift < 4.5),
    `peak shoulder lifts of ${lifts} atlas pixels`,
  );
});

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

test("the volumes open to a wider spread on the Blender timeline", async (t) => {
  const browser = await chromium.launch({ executablePath: process.env.PERF_CHROMIUM });
  t.after(() => browser.close());
  const page = await browser.newPage();
  for (const id of ["quill", "lyre"]) {
    const bytes = await readFile(
      new URL(`../../apps/blog/public/media/skills/${id}-book.webp`, import.meta.url),
    );
    const widths = await page.evaluate(async (base64) => {
      const atlas = new Image();
      atlas.src = "data:image/webp;base64," + base64;
      await atlas.decode();
      const canvas = document.createElement("canvas");
      canvas.width = atlas.width / 6;
      canvas.height = atlas.height / 6;
      const ctx = canvas.getContext("2d");
      return Array.from({ length: 36 }, (_, index) => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(atlas, -(index % 6) * canvas.width, -Math.floor(index / 6) * canvas.height);
        const line = ctx.getImageData(0, canvas.height / 2, canvas.width, 1).data;
        return line.filter((v, i) => i % 4 === 3 && v > 128).length / canvas.width;
      });
    }, bytes.toString("base64"));
    assert.ok(widths[0] > 0.34 && widths[0] < 0.58);
    assert.ok(widths.at(-1) > widths[0] * 1.6);
  }
});

test("the temple ships keyed poses for both vigil and invocation", async () => {
  const bytes = await readFile(
    new URL("../../apps/blog/public/media/skills/oracle.glb", import.meta.url),
  );
  const gltf = JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)));
  const binary = 28 + bytes.readUInt32LE(12);
  for (const name of ["Vigil", "Invoke"]) {
    const clip = gltf.animations?.find((a) => a.name === name);
    assert.ok(clip, name);
    for (const bone of [
      "Mask",
      "WestHand",
      "EastHand",
      "WestShoulder",
      "EastShoulder",
      "MantleWest",
      "MantleEast",
    ]) {
      const track = clip.channels.find(
        ({ target }) => target.path === "rotation" && gltf.nodes[target.node].name === name + bone,
      );
      assert.ok(track, bone);
      const output = gltf.accessors[clip.samplers[track.sampler].output];
      const view = gltf.bufferViews[output.bufferView];
      const start = binary + (view.byteOffset ?? 0) + (output.byteOffset ?? 0);
      const rotation = (i) =>
        Array.from({ length: 4 }, (_, j) => bytes.readFloatLE(start + 16 * i + 4 * j));
      const first = rotation(0);
      const difference = (i) => Math.max(...rotation(i).map((v, j) => Math.abs(v - first[j])));
      assert.ok(difference(output.count - 1) < 0.0001, bone + " returns to rest");
      assert.ok(
        Array.from({ length: output.count }, (_, i) => difference(i)).some((n) => n > 0.02),
        bone + " moves",
      );
    }
  }
});
