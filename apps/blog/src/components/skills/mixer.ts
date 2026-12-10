/** One continuous temple bed, with independent short-lived voices above it.
 * Suspending the context freezes the playhead, including the loop's position. */
const cues = ["open", "close", "copy", "summon", "thunder", "distant", "invoke", "quill"] as const;
const lines = ["audet", "iterum", "satis"] as const;
type Render = (typeof cues)[number] | (typeof lines)[number] | "ambience";
export type ShelfCue = (typeof cues)[number] | "strikeJupiter";

export function createTempleMixer() {
  const context = new AudioContext();
  const master = context.createGain();
  const room = context.createGain();
  master.gain.value = 0;
  room.gain.value = 0.48;
  room.connect(master);
  master.connect(context.destination);
  const mouth = context.createAnalyser();
  mouth.fftSize = 512;
  const waveform = new Uint8Array(mouth.fftSize);
  const speechGain = context.createGain();
  mouth.connect(speechGain);
  speechGain.connect(master);
  let speaker: AudioBufferSourceNode | null = null;
  let nextLine = 0;
  let lastCrack = -1;
  const controller = new AbortController();
  const buffers = new Map<Render, Promise<AudioBuffer>>();
  const voices = new Set<AudioBufferSourceNode>();
  let bed: AudioBufferSourceNode | undefined;
  let active = false;
  let generation = 0;
  let suspension: ReturnType<typeof setTimeout>;

  function load(cue: Render) {
    const cached = buffers.get(cue);
    if (cached) return cached;
    const pending = fetch(`/media/skills/${cue}.${cue === "ambience" ? "mp3" : "wav"}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Shelf sound ${cue} returned ${response.status}`);
        return context.decodeAudioData(await response.arrayBuffer());
      })
      .catch((error: unknown) => {
        buffers.delete(cue);
        throw error;
      });
    buffers.set(cue, pending);
    return pending;
  }
  function report(error: unknown) {
    if (!controller.signal.aborted) console.warn("Temple audio could not play", error);
  }
  function wake() {
    if (controller.signal.aborted) return;
    if (active) {
      if (context.state !== "running") void context.resume().catch(report);
      return;
    }
    active = true;
    clearTimeout(suspension);
    const ticket = ++generation;
    // resume() must be called directly inside the unlocking user gesture.
    void context
      .resume()
      .then(async () => {
        if (!active || generation !== ticket) return;
        master.gain.setTargetAtTime(0.84, context.currentTime, 0.035);
        for (const cue of cues) void load(cue).catch(report);
        void load(lines[nextLine]).catch(report);
        if (bed) return;
        const buffer = await load("ambience");
        if (!active || generation !== ticket) return;
        bed = context.createBufferSource();
        bed.buffer = buffer;
        bed.loop = true;
        bed.connect(room);
        bed.start();
      })
      .catch((error: unknown) => {
        if (ticket === generation) active = false;
        report(error);
      });
  }
  function sleep() {
    if (!active) return;
    active = false;
    generation++;
    master.gain.setTargetAtTime(0, context.currentTime, 0.012);
    if (speaker?.buffer) speaker.stop(context.currentTime + 0.055);
    speaker = null;
    suspension = setTimeout(() => {
      for (const voice of voices) voice.stop();
      void context.suspend().catch(report);
    }, 65);
  }
  // Reserve the mouth at impact, including while its first sample decodes. Repeated
  // casts keep their own cracks but cannot interrupt a word or queue a later chorus.
  function reply(pan: number) {
    if (speaker) return;
    const source = context.createBufferSource();
    speaker = source;
    const ticket = generation;
    const afterCrack = context.currentTime + 0.12;
    void load(lines[nextLine])
      .then((buffer) => {
        if (!active || ticket !== generation || speaker !== source) {
          if (speaker === source) speaker = null;
          return;
        }
        source.buffer = buffer;
        const position = context.createStereoPanner();
        position.pan.value = pan * 0.36;
        source.connect(position);
        position.connect(mouth);
        source.onended = () => {
          if (speaker === source) speaker = null;
          source.disconnect();
          position.disconnect();
        };
        source.start(Math.max(afterCrack, context.currentTime));
        nextLine = (nextLine + 1) % lines.length;
        void load(lines[nextLine]).catch(report);
      })
      .catch((error: unknown) => {
        if (speaker === source) speaker = null;
        report(error);
      });
  }
  function speechLevel() {
    if (!active || !speaker?.buffer) return 0;
    mouth.getByteTimeDomainData(waveform);
    let power = 0;
    for (const value of waveform) power += ((value - 128) / 128) ** 2;
    return Math.min(1, 9 * Math.sqrt(power / waveform.length));
  }
  function play(cue: ShelfCue, pan = 0, rate = 1) {
    if (!active) return;
    const ticket = generation;
    const render = cue === "strikeJupiter" ? "thunder" : cue;
    void load(render)
      .then((buffer) => {
        if (ticket !== generation || !active) return;
        const source = context.createBufferSource();
        source.buffer = buffer;
        const position = context.createStereoPanner();
        position.pan.value = pan * 0.68;
        source.connect(position);
        const level = context.createGain();
        if (render === "thunder") {
          const since = context.currentTime - lastCrack;
          level.gain.value = Math.min(1, 0.46 + since * 1.8);
          source.playbackRate.value = rate;
          lastCrack = context.currentTime;
        }
        position.connect(level);
        level.connect(master);
        // Bound the number of tails during rapid taps. The bed stays on its own bus.
        if (voices.size >= 8) {
          const oldest = voices.values().next().value;
          oldest?.stop();
          if (oldest) voices.delete(oldest);
        }
        voices.add(source);
        source.onended = () => {
          voices.delete(source);
          source.disconnect();
          position.disconnect();
          level.disconnect();
        };
        source.start();
        // Even on a cold cache the strike must sound before Jupiter can answer it.
        if (cue === "strikeJupiter") reply(pan);
      })
      .catch(report);
  }
  function setReading(reading: boolean) {
    speechGain.gain.setTargetAtTime(reading ? 0.45 : 1, context.currentTime, 0.09);
    room.gain.setTargetAtTime(reading ? 0.18 : 0.48, context.currentTime, reading ? 0.16 : 0.35);
  }
  function dispose() {
    active = false;
    generation++;
    clearTimeout(suspension);
    controller.abort();
    void context.close().catch(report);
  }
  return { wake, sleep, play, speechLevel, setReading, dispose };
}
