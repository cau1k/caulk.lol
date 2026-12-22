import assert from "node:assert/strict";
import test from "node:test";
import {
  filterWriting,
  chapter,
  nextChapter,
  chapters,
} from "../src/components/journal/library.ts";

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

test("the story follows the author, even if the essays are opened out of order", () => {
  const [writing, cache, review] = chapters;
  assert.equal(chapter("/posts/prompt-caching-sucks"), cache);
  assert.equal(chapter("/posts/unrelated"), undefined);
  assert.equal(nextChapter({ review: 0 }), writing);
  assert.equal(nextChapter({ review: 0, byline: 1 }), cache);
  assert.equal(nextChapter({ review: 0, cache: 1, byline: 0 }), undefined);
  assert.equal(nextChapter({ review: 0, cache: 1, byline: undefined }), writing);
  assert.equal(review.choices[1].label, "Run it on macOS");
});
