import assert from "node:assert/strict";
import test from "node:test";
import { filterWriting, illustration } from "../src/components/journal/library.ts";

const letters = [
  {
    title: "Beyond good and evil",
    tags: ["Philosophy", "Open source"],
    description: "On authorship",
  },
  { title: "An obscure tool", tags: [], description: "Machines and dreams" },
  { title: "Others", tags: ["dreams"] },
];

test("archive queries match a new title, tags and descriptions in publication order", () => {
  assert.deepEqual(filterWriting(letters, "  DREAMS "), letters.slice(1));
  assert.deepEqual(filterWriting(letters, "author PHILOSOPHY"), letters.slice(0, 1));
  assert.deepEqual(filterWriting(letters, "obscure"), [letters[1]]);
  assert.deepEqual(filterWriting(letters, "missing"), []);
  assert.deepEqual(filterWriting(letters, "  "), letters);
});

test("etchings follow the first topic, independent of an essay’s position in the list", () => {
  assert.equal(illustration(["philosophy", "ai"]), "bust");
  assert.equal(illustration(["ai", "infra"]), "computer");
  assert.equal(illustration(["personal", "philosophy"]), "quill");
  assert.equal(illustration([]), "quill");
});
