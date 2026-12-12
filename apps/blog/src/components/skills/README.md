# The Skill Archive

`catalog.ts` supplies the reading table, plaintext list, source links and install commands. Each entry pairs a portrait of its Blender model with attribution and a pinned skill source. Native dialogs handle focus trapping and Escape. Closing the reader returns focus to the last skill read.

## Browsing the archive

Each volume is present on arrival. Hovering or focusing plays its Blender page turn. Moving away reverses the turn from the current frame. Click or tap to finish the motion and bring the chosen volume forward. Left and right arrow keys browse books. Scroll, swipe, use the lower corners or press Page Up and Page Down to turn pages. Swiping past either end opens the adjacent book. Native horizontal scrolling and edge buttons appear when the collection exceeds the table width. A long collection lives only in the browser fixture at `skills.html?collection=long`.

Add a skill in `catalog.ts` with a stable ID, a title, a binding name and its reviewed source. Render the matching `<binding>-cover.webp` and `<binding>-book.webp` from the same camera using `books.py`. The viewer shares textures between identical bindings and loads animated sheets only near the visible shelf. Jupiter’s two sculpted gifts stay paired with the writing and sound books.

The illustrated reader fetches the same pinned Markdown file as the install command on first open. The host must allow cross-origin reads. `folio/manuscript.tsx` caches the text in memory for the lifetime of the page and typesets the reviewed Markdown subset as React elements. Check new manuscripts for unsupported syntax. The front matter stays in the install file. The body flows across two columns on desktop or one on phones. After fonts load or the viewport changes, `folio/index.tsx` counts columns again and updates the tab order.

The Thinker follows a passing pointer, looks at books and turns further on a deliberate press. He lifts his chin away from his hand to address the reader. Tap him to hear a Latin line with an English translation. After the first line, tap the moon or the clouds to cue a remark about kings or the wind. The next tap on the philosopher plays the queued line and leaves the regular sequence in place. Passing through a cloud displaces it. Press either bank of mist or the moon to reveal a crown of stars and send a gust through the wool. The two fires sound a harp and change the light. Read the collection or consult the philosopher three times to find the storm temple. Sound starts on the first gesture. M mutes the mix and remembers the setting. Plaintext never creates an audio context.

Each camera has its own lens, moon and braziers. Keep the media query in `archive/forum.tsx` aligned with the portrait rules in `archive/room.css`. The video and the gesture canvas share a single projection. Reduced motion uses the complete still and the book covers. The video and actor pause behind dialogs and in hidden tabs.

The static host can serve the entire MP4 to a byte-range request. WebKit may fire `playing` but stay on frame zero in that case. Fetch the selected camera once and use FileReader to produce a local data URL. This also avoids unreliable seeks into Blob URLs on WebKit with GStreamer. Only the original MP4 travels over the network. Rotation cancels unfinished transfers. Verify that playback time advances on the hosted page.

## Rendering the forum

Open `apps/blog/scripts/assets/forum/forum.blend` in Blender 5.2. The packed scene includes the stone, garments, laurel, gesture shapes, gilded rings, colonnade, lamps, fire, sky and the wide camera. The 192 frames play at 24 fps. Frame 193 matches frame 1 to close the loop. The portrait build changes the lens, moves the moon and brings both fires forward.

[The Thinker by Auguste Rodin, scanned by Rigsters](https://zenodo.org/records/10328263) is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [original scan](https://sketchfab.com/3d-models/the-thinker-by-auguste-rodin-08a1e693c9674a3292dec2298b09e0ae) was reposed, given a marble finish, dressed, lit and animated for this archive. Attribution also travels in the packed project and in Controls.

To regenerate the media from the repository root, use Blender 5.2 with Cycles and OptiX, Bash and FFmpeg with libx264 and libwebp. The builder checks the original file against the Zenodo checksum. Both editable camera projects stay in the output directory.

```sh
work=$(mktemp -d)
curl -fL 'https://zenodo.org/api/records/10328263/files/08a1e693c9674a3292dec2298b09e0ae.glb/content' -o "$work/scan.glb"
bash apps/blog/scripts/assets/forum/render.sh "$work/scan.glb" "$work"
```

`attention.py` renders the actor separately. The figure still casts shadows and reflections in the room. `anatomy.py` separates the jaw and hand on the original scan, closes the surfaces, models the lips and attaches the laurel to the skull.

### The seated rig

`skeleton.py` locates 60 bones on the registered casting. Right and left refer to the statue. The right elbow rests on the left knee. The digit paths start at the knuckles except for the thumbs, which start at the saddle joints. `skin.py` blends the weights along mesh edges so a nearby fingertip cannot pull on the cheek. The pedestal stays still.

`motion.py` rotates the pelvis around the supporting hip. It solves the knees and hanging elbow by intersecting the reach spheres of the attached bones. The right shoulder slides along the reach sphere of the planted elbow. The two sides of the forearm roll by different amounts. The fingers release in sequence. These transforms are baked to the armature as editable local keys.

The neck settles at eye contact. For the moon, `look_up` measures the turn from that pose to a single target in the casting's coordinate system. C7, C4, the atlas and the skull take cumulative shares of that turn. Adjust the target in `motion.py` using the face axes from `skin.py`. The positive depth axis points into the head. Blender's local rotation limits in `skeleton.py` are specific to the bone axes on this seated scan. All four bones stay connected to their parents. The jaw receives its share of the skull weights after neck smoothing so speaking cannot pull on the throat.

`fibres.py` defines 79 fitted paths. `muscles.py` uses them to build tapered meshes and to compute the surface relief on the stone. To inspect them, enable the **Muscles and tendons** collection in the viewport and hide the Senator mesh and mantle. Select **Orator** to inspect the controls for pressure, grip, speech and gaze. The guides stay out of the camera pass. They approximate the visible action on this fused scan. The cast eyelids compress during the lift. There are no separate eyeballs.

`verify.py` runs on the saved file before packing. It checks skin coverage, joint continuity, foot and elbow contact, the extent of the weight shift and the expression drivers. It measures the face's elevation, roll and change of heading through the upward glance, then tests the neck limits by driving each local axis past both stops.

The timeline in `attention.blend` is a library of poses. Use its markers to inspect each movement.

| Frames | Action |
| --- | --- |
| 1–25 | Left to right, resting on the hand at 13 |
| 26–37 | Turn from the west book toward the reader |
| 38–49 | Turn from the east book toward the reader |
| 50–105 | Lift from the hand, face the reader at 89, follow the moon |
| 106–144 | Repeat frames 82–94 at three more jaw openings |
| 145–156 | Uncurl the other hand |
| 157–213 | Repeat five turns and fourteen lifts at rest, half breath and full breath |
| 214–255 | Send two waves along the mantle |

`plates.py` packs five overlapping regions into `orator.webp`. Its gates use the same camera coordinates as `archive/performance.ts`. The masks sum to one. The legs reuse the nineteen stances from the first row of chest samples. The gold seam separates the shifting knee from the wind-driven hem. The player blends up to four head poses so the Thinker can nod while speaking.

`archive/posture.ts` preserves position, velocity and acceleration through changes of aim. The two curved turns are tangent to the main paths. Each begins halfway through a sideways glance and ends 30% through the lift. The speech clock reserves enough time to complete that turn before the first vowel. A separate, slower response controls the hanging hand.

The player samples the chest at the same angle as the head, then blends between adjacent breath depths. The chest settles at eye contact while the neck continues up to the moon. `archive/respiration.ts` varies the extent of each breath and eases the rise and fall to zero velocity on either side of that peak. A longer release leads into a short pause. The hanging wool responds to the wind independently. The clocks stop when a dialog opens or the tab is hidden.

`clouds.py` bends a thin layer of moonlit mist with a broad current. A second noise field stretches the finer strands along the wind. Both fields follow closed paths over forty frames. Keep their exposure low enough for the stone and stars to show through the overlapping layers. `stars.py` draws the seven stars and connecting threads. `archive/weather.ts` samples both Blender passes behind the figure. In portrait the brass from `occlusion.py` stays in front of the hem. `archive/screen.ts` projects the movie, sky and actor through the same resolution limit, pigment map and 74-level dither as the storm temple. Both rooms import `grain.ts` and share the scanlines in `scene.css`. The reader and captions stay at display resolution.

## Rendering the philosopher’s voice

The Thinker has seven original remarks on power. The Latin performances use Kokoro-82M v1 with a blend of the Nicola and Onyx voices. `scripts/audio/vox.py` pins the model and voice checksums, supplies the phonemes and pauses, and adds early reflections and a short stone-room tail. Each entry in `LINES` pairs the Latin and English captions with the phonemes for that take. The browser reads the captions, duration and jaw curve from `timing.json`. Regenerate that file and the recordings together using uv and FFmpeg.

```sh
work=$(mktemp -d)
uv run scripts/audio/vox.py "$work"
cp "$work"/out/*.mp3 apps/blog/public/media/skills/
cp "$work/out/timing.json" apps/blog/src/components/skills/archive/
```

The voice script stretches the dry performance by 7/6 after the original tape transfer. This drops the register by 2.67 semitones while leaving the reflections at their original times. If the words or pace change, mark the new vowels, closures and pauses in `GESTURES` in milliseconds from the start of the finished recording. The mixer gives the head a 1.12 second lead to turn from either book, then samples the jaw at 40 Hz against the audio clock. Each line reserves the voice until its tail ends. Mute, a hidden tab or opening a book cancels pending speech. With sound off, the Latin and translation still appear. With reduced motion, the voice remains available over the still image.

`books.py` mounts the quill and lyre on separate leather bindings. `vellum.py` builds both sides of each leaf along an arc of constant length. The cover rotates at the spine, then each page turns with a slight corner lead. `archive/book.tsx` plays the 6 × 6 sheet using the Web Animations API. `effects.py` supplies the smaller sky and fire accents.

The same build runs `codex.py` and `seal.py` for each binding, leaving editable `<binding>-reader.blend` projects in the output directory. `fold.py` samples the lift, glyph and curling paper actions into `folio/fold.json`. Edit the source motion in Blender and regenerate this file with `render.sh`. During a turn, `folio/print.ts` measures the live words with DOM ranges. `folio/motion.ts` projects that print onto the moving sheet and clears the canvas when the leaf lands. The underlying HTML stays selectable. The display face is Pirata One, distributed with its license under `public/fonts/pirata`.

## Rendering the archive score

Instrumental scores in `scripts/audio/` run offline in Walzer at revision `0409ec4`. See `.agents/skills/walzer/SKILL.md` for setup. From the Walzer checkout, set `repo` to the absolute path of this repository and run the following with FFmpeg installed.

```sh
media="$repo/apps/blog/public/media/skills"
for cue in glass harp wisp awaken comet library; do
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
