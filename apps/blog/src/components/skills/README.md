# Jupiter’s skill oracle

`catalog.ts` supplies the relics, plaintext list, source links and install commands. Each entry has a pixel illustration, attribution and a pinned skill source. Selecting a relic opens a native dialog with keyboard focus trapping and Escape support.

## The encounter

The scene starts with Jupiter floating above a ruined temple. His mask, jaw, mantle, shoulders, elbows and hands have independent pivots. Natural bolts travel from the clouds to a moving palm. A tap gives the bolt a second destination at the point touched. Approaching Jupiter releases the quill and lyre. Both orbit his hands on luminous threads. Selecting one briefly holds its position, turns it into a seal and moves the camera toward it before the reader opens. Skip intro reveals the two relics immediately.

Blender source lives in `apps/blog/scripts/assets/oracle/`. Run the following from the repository root to regenerate the checked-in model. The builder names each pivot for the Three.js renderer and bakes the palette into vertex colors.

```sh
blender -b -P apps/blog/scripts/assets/oracle/build.py
```

`oracle/renderer.ts` animates the joints at up to 30 fps and caps the drawing buffer at 720 × 510. Each surface uses a nearest-filtered patina. `oracle/weather.ts` draws the branched core, corona and impact sparks. `oracle/orbit.ts` unprojects the icons’ positions to attach the threads. The same coordinates drive the visible buttons and their hit targets. `oracle/atmosphere.ts` renders the temple to a texture. The screen shader in `storm.frag` combines it with advected cloud banks, stepped fog, the local shockwave and the selection seal.

The sky and the quill and lyre illustrations are original generated pixel art, reduced to small palettes and stored in `public/media/skills/`. The wide and tall posters are captures of the same browser-rendered scene with the interface hidden. Reduced motion uses the posters and keeps both skills playable. The renderer pauses while the reader is open or the scene is hidden.

## Sound

Sound is opt-in. The six scores in `scripts/audio/` use Walzer’s built-in synthesizers. Follow `.agents/skills/walzer/SKILL.md` to set up the pinned Rust/WASM renderer. From that checkout, render a score and convert it to mono 24 kHz PCM.

```sh
npm run render -- /path/to/caulk.lol/scripts/audio/thunder.music.js --wasm --tail=0
ffmpeg -i artifacts/thunder-wasm.wav -ac 1 -ar 24000 /path/to/caulk.lol/apps/blog/public/media/skills/thunder.wav
```

## Navigation and tests

Scene and plaintext link to prerendered documents at `?view=scene` and `?view=plain`. `lib/prerender.ts` selects the matching document before hydration. The TanStack Start prerender patch preserves search parameters when normalizing trailing slashes. See `test/start-prerender.test.mjs` and `scripts/browser/skills.test.mjs` for coverage.

Encounter reference: <https://skills.kitlangton.com>. Writing skill: <https://gist.github.com/Maharshi-Pandya/a20082812fef32fc2dc7c50990cf74fb>.
