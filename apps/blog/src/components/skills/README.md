# The Skill Archive

`catalog.ts` supplies the illustrated deck, plaintext list, source links and install commands. Each entry pairs a portrait of its Blender model with attribution and a pinned skill source. Native dialogs handle focus trapping and Escape. The illustrated reader turns pages with arrows or a swipe. Closing it returns focus to the last skill read.

## Playing the archive

Enter reveals the tablets. Escape skips the turn. R returns to the entrance. Tap the moon for shooting stars, the west brazier to switch instruments or the east brazier to change the light. Read both skills or consult the philosopher three times to reveal the storm temple. The Controls dialog lists shortcuts.

Each camera has its own framing and placement of the moon and braziers. Keep the media query in `archive/forum.tsx` aligned with the portrait rules in `archive/room.css`. Targets use coordinates within the shot. Notes use viewport coordinates so that a note rings out under the pointer even when the columns are cropped. Reduced motion uses the first frame and skips loading the film and the canvas effects. The video pauses behind a dialog or in a hidden tab.

The archive instrument uses a D minor pentatonic scale. Drag across the scene, slide across the diamonds, or press 1–8. The repeat button plays the last eight pitches at 375 ms intervals. Live notes play over the phrase while it loops. Stop the loop to edit it. B changes the voice of both the phrase and live notes. M mutes the entire mix and remembers the setting. The first interaction unlocks audio. Plaintext never creates an audio context.

## Rendering the forum

Open `apps/blog/scripts/assets/forum/forum.blend` in Blender 5.2. The packed scene includes the stone, garments, laurel, animated head, gilded rings, colonnade, lamps, fire, sky and the wide camera. The 192 frames play at 24 fps. Frame 193 matches frame 1 to close the loop. The portrait build changes the lens, moves the moon and brings both fires forward.

[The Thinker by Auguste Rodin, scanned by Rigsters](https://zenodo.org/records/10328263) is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [original scan](https://sketchfab.com/3d-models/the-thinker-by-auguste-rodin-08a1e693c9674a3292dec2298b09e0ae) was reposed, given a marble finish, dressed, lit and animated for this archive. Attribution also travels in the packed project and in Controls.

To regenerate the media from the repository root, use Blender 5.2 with Cycles and OptiX, Bash and FFmpeg with libx264 and libwebp. The builder checks the original file against the Zenodo checksum. Both editable camera projects stay in the output directory.

```sh
work=$(mktemp -d)
curl -fL 'https://zenodo.org/api/records/10328263/files/08a1e693c9674a3292dec2298b09e0ae.glb/content' -o "$work/scan.glb"
bash apps/blog/scripts/assets/forum/render.sh "$work/scan.glb" "$work"
```

`tablets.py` mounts the two storm temple gifts on bronze and stone. The browser steps through the 20 rendered poses in each 5 × 4 sheet and reverses the turn on selection. Text stays in the document. `effects.py` renders a second set of 6 × 4 sheets for the meteor and each instrument. The canvas composites those frames on demand, with black representing zero added light. Keep the frame order in `render.sh`, `archive/tablet.tsx` and `archive/spells.ts` in sync.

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

`oracle/poses.py` exports two Blender NLA tracks. Vigil carries Jupiter’s idle motion. Invoke plays once per strike. Separate parent pivots keep both performances independent of live aiming and lip sync. `oracle/renderer.ts` plays the clips at up to 30 fps and caps the drawing buffer at 720 × 510. The temple uses a nearest-filtered patina. The quill and lyre have faceted enamel that catches the moving lights. `oracle/weather.ts` draws the branched core, corona and impact sparks. `oracle/orbit.ts` unprojects the icons’ positions to attach the threads. The same coordinates drive the visible buttons and their hit targets. `oracle/atmosphere.ts` renders the temple to a texture. The screen shader in `storm.frag` combines it with advected cloud banks, stepped fog, the local shockwave and the selection seal.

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
