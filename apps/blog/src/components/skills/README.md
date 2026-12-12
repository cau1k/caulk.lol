# The Skill Archive

`catalog.ts` supplies the illustrated deck, plaintext list, source links and install commands. Each entry pairs a portrait of its Blender model with attribution and a pinned skill source. Native dialogs handle focus trapping and Escape. The illustrated reader turns pages with arrows or a swipe. Closing it returns focus to the last skill read.

## Playing the archive

Enter opens the book. Escape deals the cards immediately. R returns to the entrance. The moon calls shooting stars, the potion changes the instrument, and the open book changes the light. Open both cards or speak to the archivist three times to reveal the storm temple. The Controls dialog lists shortcuts.

The two paintings use separate compositions. Keep the `picture` breakpoint in `archive/index.tsx` aligned with the portrait rules in `archive/room.css`. The interactive objects and eyes use coordinates relative to the art. The spell canvas uses coordinates relative to the viewport. This keeps the center of a burst under the pointer even when the sides of the painting are cropped. Reduced motion skips the canvas and the card flight.

The archive instrument uses a D minor pentatonic scale. Drag across the scene, slide across the diamonds, or press 1–8. The repeat button plays the last eight pitches at 375 ms intervals. Live notes play over the phrase while it loops. Stop the loop to edit it. B changes the voice of both the phrase and live notes. M mutes the entire mix and remembers the setting. The first interaction unlocks audio. Plaintext never creates an audio context.

## Rendering the archive score

All scores in `scripts/audio/` run offline in Walzer at revision `0409ec4`. See `.agents/skills/walzer/SKILL.md` for setup. From the Walzer checkout, set `repo` to the absolute path of this repository and run the following with FFmpeg installed.

```sh
media="$repo/apps/blog/public/media/skills"
for cue in glass harp wisp awaken murmur comet library; do
  npm run render -- "$repo/scripts/audio/$cue.music.js" --wasm --tail=0
done

# Level in dB, time to start the final fade, channel count.
render_cue() {
  ffmpeg -i "artifacts/$1-wasm.wav" -ar 24000 -ac "$4" \
    -af "volume=${2}dB,afade=t=out:st=$3:d=0.12" "$media/$1.wav"
}
render_cue glass 2 1.75 1
render_cue harp -4 1.87 1
render_cue wisp 10 1.47 1
render_cue awaken -1 2.54 2
render_cue murmur 6 1.05 1
render_cue comet 6 2.54 2

# The last bar reprises the first. Crossfade those bars to preserve the reverb.
ffmpeg -i artifacts/library-wasm.wav -filter_complex \
  '[0:a]atrim=start=4:end=32,asetpts=PTS-STARTPTS[m];[0:a]atrim=start=32:end=36,asetpts=PTS-STARTPTS[t];[0:a]atrim=start=0:end=4,asetpts=PTS-STARTPTS[h];[t][h]acrossfade=d=4:c1=qsin:c2=qsin[s];[m][s]concat=n=2:v=0:a=1,aresample=32000,volume=6dB[a]' \
  -map '[a]' -c:a libmp3lame -q:a 4 "$media/library.mp3"
```

## The hidden storm temple

The scene starts with Jupiter floating above a ruined temple. His mask, jaw, mantle, shoulders, elbows and hands have independent pivots. Natural bolts travel from the clouds to a moving palm. A tap gives the bolt a second destination at the point touched. Approaching Jupiter releases the quill and lyre. Both orbit his hands on luminous threads. Selecting one pulls the rotating mesh into the seal. The last rendered frame opens the reader. Closing it lets the same mesh drift back to its orbit. Skip intro reveals the two relics immediately.

Blender source lives in `apps/blog/scripts/assets/oracle/`. Run the following from the repository root to regenerate the checked-in model. The builder names each pivot for the Three.js renderer and bakes the palette into vertex colors.

```sh
blender -b -P apps/blog/scripts/assets/oracle/build.py
blender -b -P apps/blog/scripts/assets/oracle/icons.py
```

`oracle/renderer.ts` animates the joints at up to 30 fps and caps the drawing buffer at 720 × 510. The temple uses a nearest-filtered patina. The quill and lyre have faceted enamel that catches the moving lights. `oracle/weather.ts` draws the branched core, corona and impact sparks. `oracle/orbit.ts` unprojects the icons’ positions to attach the threads. The same coordinates drive the visible buttons and their hit targets. `oracle/atmosphere.ts` renders the temple to a texture. The screen shader in `storm.frag` combines it with advected cloud banks, stepped fog, the local shockwave and the selection seal.

The sky is original pixel art. The transparent quill and lyre portraits come from the same glTF meshes as the moving gifts. The wide and tall posters are captures of the same browser-rendered scene with the interface hidden. Reduced motion uses the posters and keeps both skills playable. The renderer pauses while the reader is open or the scene is hidden.

### Temple sound

The wind and detuned fifth share a continuous stereo loop. The reader eases its gain down, then back up on exit. Each one-shot has its own panned voice so reverberation can overlap the next gesture. Render one-shots as mono 24 kHz PCM.

```sh
npm run render -- /path/to/caulk.lol/scripts/audio/thunder.music.js --wasm --tail=0
ffmpeg -i artifacts/thunder-wasm.wav -ac 1 -ar 24000 /path/to/caulk.lol/apps/blog/public/media/skills/thunder.wav
```

A direct cast has an immediate crack and a second stroke around 270 ms. The cloud strike has about 360 ms of silence before the bass roll. A ray through the last drawn camera pose picks the piece of armor the player touched. The bolt follows that piece during recoil. The keyboard command aims at the breastplate. In the still scene the same interaction uses the contours of each poster.

Jupiter cycles through _Quis audet?_, _Iterum?_, and _Satis est._ Each line finishes before another begins. The mixer reads the voice waveform to move his jaw. To regenerate the three mono clips, render the throat carrier in the Walzer checkout, then run the offline Latin voice and formant mix with eSpeak NG and FFmpeg installed.

```sh
npm run render -- /path/to/caulk.lol/scripts/audio/throat.music.js --wasm --tail=0
python /path/to/caulk.lol/scripts/audio/voice.py artifacts/throat-wasm.wav
```

For the ambience, render `ambience.music.js` with the same Walzer command. Its 24-second arrangement includes lead-in and release time. Crossfade the last two seconds of the chosen take into its first two, then encode the loop:

```sh
ffmpeg -i artifacts/ambience-wasm.wav -filter_complex \
  '[0:a]atrim=start=5:end=20,asetpts=PTS-STARTPTS[m];[0:a]atrim=start=20:end=22,asetpts=PTS-STARTPTS[t];[0:a]atrim=start=3:end=5,asetpts=PTS-STARTPTS[h];[t][h]acrossfade=d=2:c1=qsin:c2=qsin[s];[m][s]concat=n=2:v=0:a=1,aresample=22050,volume=5dB[a]' \
  -map '[a]' -c:a libmp3lame -q:a 4 /path/to/caulk.lol/apps/blog/public/media/skills/ambience.mp3
```

## Navigation and tests

Scene and plaintext link to prerendered documents at `?view=scene` and `?view=plain`. `lib/prerender.ts` selects the matching document before hydration. The TanStack Start prerender patch preserves search parameters when normalizing trailing slashes. See `test/start-prerender.test.mjs` and `scripts/browser/skills.test.mjs` for coverage.

Encounter reference: <https://skills.kitlangton.com>. Writing skill: <https://gist.github.com/Maharshi-Pandya/a20082812fef32fc2dc7c50990cf74fb>.
