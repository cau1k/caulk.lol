/** Capture the text actually typeset on this leaf, just for its moving face.
 * Range rectangles follow CSS columns, font substitution and line wrapping.
 * At rest the visible page is always selectable HTML. */
export function print(
  doc: HTMLElement,
  image: HTMLImageElement,
  bounds: DOMRect,
  centre: number,
  width: number,
  height: number,
  y: number,
  left: boolean,
) {
  const ink = document.createElement("canvas");
  const ratio = Math.min(2, 840 / width);
  ink.width = Math.round(width * ratio);
  ink.height = Math.round(height * ratio);
  const ctx = ink.getContext("2d")!;
  ctx.scale(ratio, ratio);
  const half = image.naturalWidth / 2;
  const page = (half * 1.395) / 1.54;
  ctx.drawImage(
    image,
    left ? half - page : half,
    image.naturalHeight * 0.055,
    page,
    image.naturalHeight * 0.875,
    0,
    0,
    width,
    height,
  );
  const x0 = bounds.x + centre - (left ? width : 0);
  const y0 = bounds.y + y;
  const visible = (rect: DOMRect) =>
    rect.x + rect.width * 0.5 >= x0 &&
    rect.x + rect.width * 0.5 < x0 + width &&
    rect.y >= y0 &&
    rect.y < y0 + height;
  const seal = doc.querySelector("img");
  if (seal?.naturalWidth) {
    const box = seal.getBoundingClientRect();
    if (visible(box)) ctx.drawImage(seal, box.x - x0, box.y - y0, box.width, box.height);
  }
  const walker = document.createTreeWalker(doc, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  ctx.textBaseline = "alphabetic";
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.parentElement || !node.textContent?.trim()) continue;
    range.selectNodeContents(node);
    if (!Array.from(range.getClientRects()).some(visible)) continue;
    const css = getComputedStyle(node.parentElement);
    ctx.font = `${css.fontStyle} ${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
    ctx.fillStyle = css.color;
    const ascent = ctx.measureText("Hg");
    for (const match of node.textContent.matchAll(/\S+/g)) {
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      const box = range.getBoundingClientRect();
      if (!visible(box)) continue;
      const baseline =
        (box.height + ascent.actualBoundingBoxAscent - ascent.actualBoundingBoxDescent) / 2;
      ctx.fillText(match[0], box.x - x0, box.y - y0 + baseline, box.width + 0.5);
    }
  }
  return ink;
}
