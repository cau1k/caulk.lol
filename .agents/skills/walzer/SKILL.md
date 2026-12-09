---
name: walzer
description: Compose short interface sounds in Walzer and render them to audio files with its Rust/WASM engine.
---

Start with the action and its material. A book opening might need a brush of paper and a low knock. A successful copy might need two short notes. Give each cue a clear ending.

Use a checkout of [Walzer](https://github.com/DominikScholz/walzer). Read `docs/API.md` at the revision you render with. The notation changes between versions. This workflow was tested at [0409ec4](https://github.com/DominikScholz/walzer/tree/0409ec4b27f51588e89616562bce947a7a8c5905).

Write a `<name>.music.js` score. Use a single bar with `loop: false`. Four beats at 600 BPM last 0.4 seconds. Use rests, a short envelope, and a little room for the release. Walzer’s built-in waves and noise work offline once the renderer is installed.

```js
import { note, song } from "walzerjs";

export default song(
  { bpm: 600, bars: 1, loop: false },
  { tap: note("d4 ~ ~ ~").sound("triangle").adsr(0.002, 0.05, 0, 0.04).gain(0.26) },
);
```

From the Walzer checkout, run `npm ci` once, then render with `npm run render -- /absolute/path/to/<name>.music.js --wasm --tail=0`. The renderer writes `artifacts/<name>-wasm.wav`. Add tail time for any release that extends past the bar.

Listen to the cue alongside its interaction. Check the first transient, the final fade, and the level against the other cues. Ship the score with the rendered asset so the sound can be revised.
