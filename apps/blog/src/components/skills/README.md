# Jupiter’s skill oracle

`catalog.ts` supplies the cards, plaintext list, source links and install commands. Each entry has a pixel illustration, attribution and a pinned skill source. Opening a card shows a native dialog with keyboard focus trapping and Escape support.

## The encounter

The scene starts with Jupiter floating above a ruined temple. His mask, jaw, mantle, shoulders, elbows and hands have independent pivots. The lightning terminates at a moving palm. Approaching him drives the camera toward the cast, deals the two skill cards and releases the orbiting votives. Skip intro reveals the cards immediately.

Blender source lives in `apps/blog/scripts/assets/oracle/`. Run the following from the repository root to regenerate the checked-in model. The builder names each pivot for the Three.js renderer and bakes the palette into vertex colors.

```sh
blender -b -P apps/blog/scripts/assets/oracle/build.py
```

`oracle/renderer.ts` animates the joints at up to 30 fps and caps the drawing buffer at 720 × 510. Each surface uses a nearest-filtered patina. `oracle/weather.ts` draws forked lightning ribbons and debris. `oracle/relics.ts` paints the orbiting tablets and the thunderbolt in Jupiter’s hand.

The sky and the quill and lyre illustrations are original generated pixel art, reduced to small palettes and stored in `public/media/skills/`. The wide and tall posters are captures of the same browser-rendered scene with the interface hidden. Reduced motion uses the posters and keeps both skills playable. The renderer pauses while the reader is open or the scene is hidden.

## Sound

Sound is opt-in. The five scores in `scripts/audio/` use Walzer’s built-in synthesizers. Follow `.agents/skills/walzer/SKILL.md` to set up the pinned Rust/WASM renderer. From that checkout, render a score and convert it to mono 24 kHz PCM.

```sh
npm run render -- /path/to/caulk.lol/scripts/audio/thunder.music.js --wasm --tail=0
ffmpeg -i artifacts/thunder-wasm.wav -ac 1 -ar 24000 /path/to/caulk.lol/apps/blog/public/media/skills/thunder.wav
```

## Navigation and tests

Scene and plaintext link to prerendered documents at `?view=scene` and `?view=plain`. `lib/prerender.ts` selects the matching document before hydration. The TanStack Start prerender patch preserves search parameters when normalizing trailing slashes. See `test/start-prerender.test.mjs` and `scripts/browser/skills.test.mjs` for coverage.

Encounter reference: <https://skills.kitlangton.com>. Writing skill: <https://gist.github.com/Maharshi-Pandya/a20082812fef32fc2dc7c50990cf74fb>.
