import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("every surface of the Blender footer exports with a mapped, embedded texture", async () => {
  const model = await readFile(new URL("../public/media/colonnade.glb", import.meta.url));
  // A GLB starts with a 12-byte header followed by the length and type of its JSON chunk.
  const gltf = JSON.parse(model.toString("utf8", 20, 20 + model.readUInt32LE(12)));
  for (const mesh of gltf.meshes) {
    for (const { attributes, material } of mesh.primitives) {
      const surface = gltf.materials[material];
      const texture = surface.pbrMetallicRoughness.baseColorTexture;
      assert.ok(texture, `${mesh.name} lost its ${surface.name} texture`);
      assert.ok(Number.isInteger(attributes[`TEXCOORD_${texture.texCoord ?? 0}`]));
      assert.ok(Number.isInteger(gltf.images[gltf.textures[texture.index].source].bufferView));
    }
  }
});

test("the footer silhouette is generated from the current engraving", async () => {
  const source = await readFile(new URL("../public/media/roman.webp", import.meta.url));
  const silhouette = await readFile(new URL("../public/media/roman.svg", import.meta.url), "utf8");
  assert.ok(
    silhouette.includes(`sha256:${createHash("sha256").update(source).digest("hex")}`),
    "regenerate the silhouette with node apps/blog/scripts/footer.mjs after changing the artwork",
  );
  const generator = await readFile(new URL("../scripts/footer.mjs", import.meta.url));
  assert.ok(
    silhouette.includes(
      `footer.mjs sha256:${createHash("sha256").update(generator).digest("hex")}`,
    ),
    "regenerate the mask after changing its contour generator",
  );
});
