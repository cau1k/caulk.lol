/** One continuous temple bed, with independent short-lived voices above it.
 * Suspending the context freezes the playhead, including the loop's position. */
const cues = ["open", "close", "copy", "summon", "thunder", "invoke", "quill"] as const;
export type ShelfCue = (typeof cues)[number];

export function createTempleMixer() {
  const context = new AudioContext();
  const master = context.createGain();
  const room = context.createGain();
  master.gain.value = 0;
  room.gain.value = 0.48;
  room.connect(master);
  master.connect(context.destination);
  const controller = new AbortController();
  const buffers = new Map<ShelfCue | "ambience", Promise<AudioBuffer>>();
  const voices = new Set<AudioBufferSourceNode>();
  let bed: AudioBufferSourceNode | undefined;
  let active = false;
  let generation = 0;
  let suspension: ReturnType<typeof setTimeout>;

  function load(cue: ShelfCue | "ambience") {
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
    suspension = setTimeout(() => {
      for (const voice of voices) voice.stop();
      void context.suspend().catch(report);
    }, 65);
  }
  function play(cue: ShelfCue, pan = 0) {
    if (!active) return;
    const ticket = generation;
    void load(cue)
      .then((buffer) => {
        if (ticket !== generation || !active) return;
        const source = context.createBufferSource();
        source.buffer = buffer;
        const position = context.createStereoPanner();
        position.pan.value = pan * 0.68;
        source.connect(position);
        position.connect(master);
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
        };
        source.start();
      })
      .catch(report);
  }
  function setReading(reading: boolean) {
    room.gain.setTargetAtTime(reading ? 0.18 : 0.48, context.currentTime, reading ? 0.16 : 0.35);
  }
  function dispose() {
    active = false;
    generation++;
    clearTimeout(suspension);
    controller.abort();
    void context.close().catch(report);
  }
  return { wake, sleep, play, setReading, dispose };
}
