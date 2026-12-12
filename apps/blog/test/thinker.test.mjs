import assert from "node:assert/strict";
import { stat } from "node:fs/promises";
import test from "node:test";
import { posture, speechLead } from "../src/components/skills/archive/posture.ts";
import { respiration } from "../src/components/skills/archive/respiration.ts";
import timings from "../src/components/skills/archive/timing.json" with { type: "json" };

test("a deep turn takes time and still reaches the speaking poses before the first vowel", () => {
  for (const fps of [15, 60, 120]) {
    const actor = posture();
    const cue = { lift: 0, turn: -23, reach: 1, idle: false, speaking: false, jaw: 0 };
    function advance(seconds) {
      let frame;
      for (let i = 0; i < Math.round(seconds * fps); i++) frame = actor.advance(1 / fps, cue);
      return frame;
    }
    const start = advance(0.25);
    assert.ok(start.pose < -2 && start.pose > -11);
    assert.ok(advance(1.25).pose < -22);
    cue.speaking = true;
    advance(speechLead);
    for (const width of timings.solium.jaw) {
      cue.jaw = width / 100;
      const { raised, pose } = actor.advance(1 / 40, cue);
      if (width > 5) assert.ok(raised && pose >= 33 && pose <= 45);
    }
  }
});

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

test("each Latin line ships with both captions, a voiced take and a quiet tail", async () => {
  assert.ok(timings.solium.jaw.length / 40 > 1.85);
  for (const [cue, { latin, english, jaw, duration }] of Object.entries(timings)) {
    assert.ok(latin.trim() && english.trim(), cue);
    const take = new URL(`../public/media/skills/${cue}.mp3`, import.meta.url);
    assert.ok((await stat(take)).size > 0, cue);
    assert.equal(jaw[0], 0);
    assert.ok(Math.max(...jaw) > 50, cue);
    assert.equal(jaw.at(-1), 0);
    assert.ok(duration - jaw.length / 40 > 0.7);
  }
});

test("both book glances follow a curved path to the reader without stopping at the knuckles", () => {
  for (const turn of [-23, 23]) {
    const actor = posture();
    const cue = { lift: 0, turn, reach: 0, speaking: false, idle: false, jaw: 0 };
    const run = () => actor.advance(1 / 60, cue);
    Array.from({ length: 120 }, run);
    cue.lift = 40;
    const samples = Array.from({ length: 100 }, run);
    const arc = samples.filter((sample) => sample.arc !== 0);
    assert.ok(arc.length > 4 && arc.length < 40, "the neck begins to rise while still turning");
    assert.ok(arc.every((step) => Math.sign(step.arc) === Math.sign(turn)));
    assert.ok(samples.at(-1).pose > 39);
    cue.lift = 0;
    const back = Array.from({ length: 120 }, run);
    assert.ok(back.some((sample) => Math.sign(sample.arc) === Math.sign(turn)));
    assert.ok(Math.abs(back.at(-1).pose - turn) < 0.2);
  }
});
