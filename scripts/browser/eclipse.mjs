import assert from "node:assert/strict";

// Compare the actual composited eclipse with the engraving in precisely the
// same pose. Positions are in the 356px moon crop, independent of device scale.
export async function checkEclipse(page) {
  const moon = page.locator(".blood-moon");
  const style = await page.addStyleTag({
    content: `
    .scene { transform: none !important }
    .scene canvas, .colony { visibility: hidden !important }
    .landscape * { transition: none !important; animation: none !important }
  `,
  });
  const box = await moon.boundingBox();
  const snap = async () => (await page.screenshot({ clip: box })).toString("base64");
  try {
    const eclipse = await snap();
    const hidden = await page.addStyleTag({ content: ".blood-moon { opacity: 0 !important }" });
    const sky = await snap();
    await hidden.evaluate((node) => node.remove());
    const phase = await page.addStyleTag({
      content: ".umbra { transform: translate(-54%, 18%) !important }",
    });
    const transit = await snap();
    await phase.evaluate((node) => node.remove());

    const result = await page.evaluate(
      async (frames) => {
        const [full, bare, half] = await Promise.all(
          frames.map(async (frame) => {
            const img = new Image();
            img.src = "data:image/png;base64," + frame;
            await img.decode();
            const ctx = document.createElement("canvas").getContext("2d");
            ctx.canvas.width = ctx.canvas.height = 356;
            ctx.drawImage(img, 0, 0, 356, 356);
            return (x, y) => ctx.getImageData(x, y, 1, 1).data[0];
          }),
        );
        return {
          leftCorner: Math.abs(half(12, 266) - bare(12, 266)),
          spire: Math.abs(full(224, 254) - bare(224, 254)),
          sky: full(236, 240),
          redMoon: bare(236, 240),
        };
      },
      [eclipse, sky, transit],
    );
    assert(
      result.sky < result.redMoon * 0.4,
      `exposed wedge beside spire: ${JSON.stringify(result)}`,
    );
    assert(result.spire < 10, "the foreground tower must remain in front of the shadow");
    assert(result.leftCorner < 10, "the moving shadow must stay inside the lunar limb");
  } finally {
    await style.evaluate((node) => node.remove());
  }
}
