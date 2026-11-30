import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

async function readTerrace() {
  const model = await readFile(new URL("../public/media/colonnade.glb", import.meta.url));
  // A GLB starts with a 12-byte header followed by the length and type of its JSON chunk.
  const jsonEnd = 20 + model.readUInt32LE(12);
  return {
    gltf: JSON.parse(model.toString("utf8", 20, jsonEnd)),
    binary: model.subarray(jsonEnd + 8),
  };
}

test("the traveler climbs and articulates in the same loop as the camera", async () => {
  const { gltf, binary } = await readTerrace();
  const traveler = gltf.nodes.findIndex((node) => node.name === "Traveler");
  assert.ok(traveler >= 0, "the walking figure must survive mesh compression");
  const [clip] = gltf.animations;
  const track = clip.channels.find(
    ({ target }) => target.node === traveler && target.path === "translation",
  );
  assert.ok(track, "export the ascent in the camera clip");
  const sampler = clip.samplers[track.sampler];
  const path = gltf.accessors[sampler.output];
  const packed = gltf.bufferViews[path.bufferView].extensions.EXT_meshopt_compression;
  const bytes = await MeshoptDecoder.decodeGltfBufferAsync(
    packed.count,
    packed.byteStride,
    binary.subarray(packed.byteOffset, packed.byteOffset + packed.byteLength),
    packed.mode,
    packed.filter,
  );
  // glTF uses Y for elevation. Animation outputs may omit min/max, so sample the exported motion.
  const floats = new DataView(bytes.buffer, bytes.byteOffset + (path.byteOffset ?? 0));
  const heights = Array.from({ length: path.count }, (_, i) =>
    floats.getFloat32(i * packed.byteStride + 4, true),
  );
  assert.ok(
    Math.max(...heights) - Math.min(...heights) > 4,
    "the traveler gains the height of the staircase",
  );
  assert.ok(Math.abs(heights[0] - heights.at(-1)) < 0.01, "the loop returns to the resting pose");
  assert.ok(gltf.accessors[sampler.input].max[0] >= 25, "allow time for the full climb");
  assert.ok(clip.channels.some(({ target }) => gltf.nodes[target.node].camera !== undefined));
  assert.ok(
    clip.channels.some(
      ({ target }) =>
        target.path === "rotation" &&
        target.node !== traveler &&
        gltf.nodes[target.node].camera === undefined,
    ),
  );
});

test("every surface of the Blender footer exports with a mapped, embedded texture", async () => {
  const { gltf } = await readTerrace();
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

test("the tread inlay ships as textured marble geometry", async () => {
  const { gltf } = await readTerrace();
  const paving = gltf.nodes.find((node) => node.name === "Opus sectile stair paving");
  assert.ok(paving, "the camera should see inlaid stone on the steps");
  const indices = new Set();
  function collect(node) {
    for (const primitive of gltf.meshes[node.mesh]?.primitives ?? []) {
      indices.add(primitive.material);
    }
    for (const child of node.children ?? []) collect(gltf.nodes[child]);
  }
  collect(paving);
  const stones = new Set([...indices].map((index) => gltf.materials[index].name));
  for (const stone of ["Verde antico", "Porphyry", "Ivory tesserae"]) {
    assert.ok(stones.has(stone), `missing ${stone} in the exported stair inlay`);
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
