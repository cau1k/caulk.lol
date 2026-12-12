import { speechLead } from "./archive/posture";
import timings from "./archive/timing.json";

/** One continuous room tone, with independent short-lived voices above it.
 * Suspending the context freezes the playhead, including the loop's position. */
const shared = ["open", "close", "copy", "invoke", "quill"] as const;
const temple = [...shared, "summon", "thunder", "distant"] as const;
const archive = ["glass", "harp", "wisp", "awaken", "comet", ...shared] as const;
const lines = ["audet", "iterum", "satis"] as const;
type Sample = (typeof temple)[number] | (typeof archive)[number];
export type Line = keyof typeof timings;
export type Speak = (line: Line, done: () => void) => boolean;
type Render = Line | Sample | (typeof lines)[number] | "ambience" | "library";
export type ShelfCue = Sample | "strikeJupiter";
export type Play = (cue: ShelfCue, pan?: number, rate?: number, gain?: number) => void;

export function createMixer(inTemple: boolean) {
  const context = new AudioContext();
  const master = context.createGain();
  const room = context.createGain();
  master.gain.value = 0;
  room.gain.value = 0.48;
  room.connect(master);
  // Catch overlapping notes and impacts without compressing the quiet bed.
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -6;
  limiter.knee.value = 4;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.18;
  master.connect(limiter);
  limiter.connect(context.destination);
  // A filtered dotted-eighth echo gives the played notes a tail independent
  // of their pitch. The reader and UI cues stay dry and articulate.
  const echo = context.createDelay();
  const tone = context.createBiquadFilter();
  const feedback = context.createGain();
  echo.delayTime.value = 0.28125;
  tone.frequency.value = 2800;
  feedback.gain.value = 0.23;
  echo.connect(tone);
  tone.connect(feedback);
  feedback.connect(echo);
  feedback.connect(master);
  const mouth = context.createAnalyser();
  mouth.fftSize = 512;
  const waveform = new Uint8Array(mouth.fftSize);
  const speechGain = context.createGain();
  mouth.connect(speechGain);
  speechGain.connect(master);
  let speaker: AudioBufferSourceNode | null = null;
  let delivery: { jaw: number[]; start: number; done: () => void } | null = null;
  let reading = false;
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
    const compressed = cue === "ambience" || cue === "library" || cue in timings;
    const pending = fetch(`/media/skills/${cue}.${compressed ? "mp3" : "wav"}`, {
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
    if (!controller.signal.aborted) console.warn("Shelf audio could not play", error);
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
        for (const cue of inTemple ? temple : archive) void load(cue).catch(report);
        void load(inTemple ? lines[nextLine] : "solium").catch(report);
        if (bed) return;
        const buffer = await load(inTemple ? "ambience" : "library");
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
    silence();
    suspension = setTimeout(() => {
      for (const voice of voices) voice.stop();
      void context.suspend().catch(report);
    }, 65);
  }
  function balance() {
    const volume = reading ? 0.18 : delivery ? 0.25 : 0.48;
    room.gain.setTargetAtTime(volume, context.currentTime, volume < 0.48 ? 0.11 : 0.35);
  }
  function finish() {
    speaker = null;
    delivery?.done();
    delivery = null;
    balance();
  }
  function silence() {
    if (speaker?.buffer) speaker.stop(context.currentTime + 0.055);
    finish();
  }

  // Reserve the voice before decoding. A second tap can't start a chorus,
  // and a late download can't restart a line after mute or navigation.
  function reply(pan: number, line?: Line, done?: () => void) {
    if (!active || speaker) return false;
    const source = context.createBufferSource();
    speaker = source;
    const start = context.currentTime + (line ? speechLead : 0.12);
    if (line && done) {
      delivery = { jaw: timings[line].jaw, start, done };
      balance();
    }
    void load(line ?? lines[nextLine])
      .then((buffer) => {
        if (!active || speaker !== source) return;
        source.buffer = buffer;
        const position = context.createStereoPanner();
        position.pan.value = pan * 0.36;
        source.connect(position);
        position.connect(mouth);
        source.onended = () => {
          if (speaker === source) finish();
          source.disconnect();
          position.disconnect();
        };
        const at = Math.max(start, context.currentTime);
        if (delivery) delivery.start = at;
        source.start(at);
        if (line) return;
        nextLine = (nextLine + 1) % lines.length;
        void load(lines[nextLine]).catch(report);
      })
      .catch((error: unknown) => {
        if (speaker === source) finish();
        report(error);
      });
    return true;
  }
  const speak: Speak = (line, done) => reply(0.17, line, done);

  function speechLevel() {
    if (!active || !speaker?.buffer) return 0;
    if (delivery) {
      // Sample the authored vowel curve on the audio clock. The reverb
      // continues for another second after the last mouth closure.
      const t = (context.currentTime - delivery.start) * 40;
      const { jaw } = delivery;
      if (t <= 0 || t >= jaw.length - 1) return 0;
      const i = Math.floor(t);
      return (jaw[i] + (jaw[i + 1] - jaw[i]) * (t - i)) / 100;
    }
    mouth.getByteTimeDomainData(waveform);
    let power = 0;
    for (const value of waveform) power += ((value - 128) / 128) ** 2;
    return Math.min(1, 9 * Math.sqrt(power / waveform.length));
  }
  function play(cue: ShelfCue, pan = 0, rate = 1, gain = 1) {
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
        source.playbackRate.value = rate;
        level.gain.value = gain;
        if (render === "thunder") {
          const since = context.currentTime - lastCrack;
          level.gain.value = Math.min(1, 0.46 + since * 1.8);
          lastCrack = context.currentTime;
        }
        position.connect(level);
        level.connect(master);
        if (render === "glass" || render === "harp" || render === "wisp") level.connect(echo);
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
  function setReading(open: boolean) {
    reading = open;
    if (reading && delivery) silence();
    speechGain.gain.setTargetAtTime(reading ? 0.45 : 1, context.currentTime, 0.09);
    balance();
  }
  function dispose() {
    active = false;
    generation++;
    clearTimeout(suspension);
    controller.abort();
    void context.close().catch(report);
  }
  return { wake, sleep, play, speak, speechLevel, setReading, dispose };
}
