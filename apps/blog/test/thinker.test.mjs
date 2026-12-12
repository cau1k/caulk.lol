import assert from "node:assert/strict";
import test from "node:test";
import { respiration } from "../src/components/skills/archive/respiration.ts";
import timings from "../src/components/skills/archive/timing.json" with { type: "json" };

test("breaths taper to rest at both ends with a longer release", (t) => {
  t.mock.method(Math, "random", () => 0.5);
  const body = respiration();
  const ribs = Array.from({ length: 1500 }, () => body.advance(1 / 100).ribs);
  const crest = ribs.indexOf(Math.max(...ribs));
  const rest = ribs.indexOf(0, crest);
  const next = ribs.findIndex((value, i) => i > rest && value > 0);
  assert.ok(crest > 100 && rest - crest > 270);
  assert.ok(next - rest > 25);
  // At 100 Hz a clipped reversal produces one large acceleration spike.
  const bends = ribs.slice(2).map((v, i) => Math.abs(v - 2 * ribs[i + 1] + ribs[i]));
  assert.ok(Math.max(...bends) < 0.0003);
});

test("the slower Latin greeting has room for two words and a quiet tail", () => {
  assert.ok(timings.salve.jaw.length / 40 > 1.85);
  for (const { jaw, duration } of Object.values(timings)) {
    assert.equal(jaw.at(-1), 0);
    assert.ok(duration - jaw.length / 40 > 0.7);
  }
});
