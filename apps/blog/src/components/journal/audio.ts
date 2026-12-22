export type Cue =
  | "link"
  | "post"
  | "open"
  | "close"
  | "key"
  | "bell"
  | "eclipse"
  | "turn"
  | "horn"
  | "sail"
  | "temple";

// D major pentatonic, shared with the score in scripts/assets/coast/sea.py.
const notes = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.26, 739.99];
const melody = [0, 2, 3, 4, 5, 4, 3, 1];
const cooldown: Partial<Record<Cue, number>> = {
  key: 0.035,
  bell: 0.09,
  eclipse: 1.1,
  horn: 1.4,
  sail: 0.95,
  temple: 1.4,
};
const random = (low: number, high: number) => low + Math.random() * (high - low);

/** Keep construction inert. The first tap must create and resume the context
 * before yielding to a fetch, including on iOS. */
export function createSound() {
  let engine: ReturnType<typeof mixer> | undefined;
  let disposed = false;
  let quiet = false;
  return {
    async wake() {
      if (disposed) return;
      engine ??= mixer(new AudioContext(), quiet);
      await engine.wake();
    },
    reading(active: boolean) {
      quiet = active;
      engine?.reading(active);
    },
    play(cue: Cue, pan = 0, index?: number) {
      engine?.play(cue, pan, index);
    },
    sleep() {
      engine?.sleep();
    },
    dispose() {
      disposed = true;
      engine?.dispose();
      engine = undefined;
    },
  };
}

function mixer(context: AudioContext, quiet: boolean) {
  const bus = context.createGain();
  const music = context.createGain();
  const fx = context.createGain();
  const limit = context.createDynamicsCompressor();
  limit.threshold.value = -5;
  limit.knee.value = 3;
  limit.ratio.value = 14;
  limit.attack.value = 0.002;
  limit.release.value = 0.23;
  bus.gain.value = 0;
  music.gain.value = 0;
  bus.connect(limit).connect(context.destination);
  music.connect(bus);
  fx.connect(bus);

  // A single reflection tail for the whole terrace. Pre-delay preserves the
  // attack of each pluck even when brushing across several links at speed.
  const hiss = context.createBuffer(1, Math.ceil(context.sampleRate / 2), context.sampleRate);
  const samples = hiss.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = random(-1, 1);
  const hall = context.createConvolver();
  const tail = context.createBuffer(2, Math.floor(context.sampleRate * 1.7), context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = tail.getChannelData(channel);
    let previous = 0;
    for (let i = Math.floor(context.sampleRate * 0.035); i < data.length; i++) {
      previous = 0.72 * previous + random(-1, 1);
      data[i] = previous * (1 - i / data.length) ** 5;
    }
  }
  hall.buffer = tail;
  const wet = context.createGain();
  wet.gain.value = 0.17;
  fx.connect(hall).connect(wet).connect(bus);

  const controller = new AbortController();
  let recording: Promise<AudioBuffer> | undefined;
  async function load() {
    const response = await fetch("/media/coast/sea.mp3", { signal: controller.signal });
    if (!response.ok) throw new Error(`Sea recording: HTTP ${response.status}`);
    return context.decodeAudioData(await response.arrayBuffer());
  }

  let active = false;
  let step = 0;
  let generation = 0;
  let pause: number | undefined;
  let loop: AudioBufferSourceNode | undefined;
  const stamps = new Map<Cue, number>();
  const playing = new Set<AudioScheduledSourceNode>();

  function balance() {
    const now = context.currentTime;
    if (loop) music.gain.setTargetAtTime(quiet ? 0.32 : 0.86, now, 0.35);
    fx.gain.setTargetAtTime(quiet ? 0.5 : 1, now, 0.18);
  }

  async function wake() {
    const ticket = generation;
    window.clearTimeout(pause);
    const resume = context.resume();
    active = true;
    // The sound switch can respond immediately while the ambience downloads.
    bus.gain.setTargetAtTime(0.91, context.currentTime, 0.018);
    balance();
    try {
      recording ??= load().catch((error: unknown) => {
        recording = undefined;
        throw error;
      });
      const [, buffer] = await Promise.all([resume, recording]);
      if (!active || ticket !== generation) return;
      if (!loop) {
        loop = context.createBufferSource();
        loop.buffer = buffer;
        loop.loop = true;
        // WebKit on Linux retains one frame of LAME padding. See sea.py.
        loop.loopStart = Math.max(0, buffer.duration - 57.6) * (1105 / 1152);
        loop.loopEnd = loop.loopStart + 57.6;
        loop.connect(music);
        loop.start(0, loop.loopStart);
        balance();
      }
    } catch (error) {
      if (ticket !== generation) return;
      sleep();
      throw error;
    }
  }

  function sleep() {
    if (!active) return;
    active = false;
    generation++;
    stamps.clear();
    const now = context.currentTime;
    bus.gain.setTargetAtTime(0, now, 0.012);
    for (const node of playing) node.stop(now + 0.07);
    pause = window.setTimeout(() => {
      if (!active && context.state !== "closed") void context.suspend();
    }, 110);
  }

  function trigger(node: AudioScheduledSourceNode, at: number, duration: number) {
    playing.add(node);
    node.onended = () => {
      playing.delete(node);
      node.disconnect();
    };
    node.start(at);
    node.stop(at + duration);
  }

  function play(cue: Cue, pan: number, index?: number) {
    if (!active) return;
    const now = context.currentTime;
    if (now - (stamps.get(cue) ?? -Infinity) < (cooldown[cue] ?? 0.08)) return;
    stamps.set(cue, now);
    const position = context.createStereoPanner();
    position.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)) * 0.78, now);
    position.connect(fx);
    const tune = random(0.999, 1.001);

    // Pair a pitched resonance with short bursts of band-limited noise.
    function envelope(delay: number, level: number, attack: number, length: number) {
      const start = now + delay;
      const volume = context.createGain();
      volume.gain.setValueAtTime(0, start);
      volume.gain.linearRampToValueAtTime(level, start + attack);
      volume.gain.exponentialRampToValueAtTime(0.00001, start + length);
      volume.connect(position);
      return volume;
    }

    function ring(hz: number, level: number, length: number, delay = 0, attack = 0.005) {
      const string = context.createOscillator();
      // A pulled string relaxes slightly into pitch as tension drops.
      string.frequency.setValueAtTime(hz * tune * 1.003, now + delay);
      string.frequency.setTargetAtTime(hz * tune, now + delay, 0.043);
      string.connect(envelope(delay, level, attack, length));
      trigger(string, now + delay, length);
    }

    function air(hz: number, level: number, length: number, delay = 0, attack = 0.004) {
      const source = context.createBufferSource();
      source.buffer = hiss;
      source.playbackRate.value = random(0.86, 1.09);
      const filter = context.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = 0.82;
      filter.frequency.setValueAtTime(hz, now + delay);
      filter.frequency.exponentialRampToValueAtTime(hz * 0.45, now + delay + length);
      source.connect(filter).connect(envelope(delay, level, attack, length));
      trigger(source, now + delay, length);
    }

    function pluck(hz: number, weight: number, at = 0) {
      ring(hz, 0.083 * weight, 1.86, at, 0.007);
      ring(hz * 2.001, 0.032 * weight, 0.92, at);
      ring(hz * 3.002, 0.01 * weight, 0.48, at);
      air(1500, 0.046 * weight, 0.07, at);
    }

    switch (cue) {
      // The first attack comes from the landmark. Its reflection moves
      // toward the centre as the camera arrives, about a second later.
      case "horn":
        position.pan.linearRampToValueAtTime(-0.12, now + 1.3);
        ring(146.83, 0.068, 3.8, 0, 0.38);
        ring(220, 0.04, 3.2, 0.06, 0.46);
        ring(293.12, 0.025, 2.8, 0.12, 0.4);
        air(460, 0.11, 0.48, 0.07, 0.23);
        return;
      case "sail":
        position.pan.linearRampToValueAtTime(0.4, now + 0.9);
        air(630, 0.21, 0.47, 0, 0.17);
        air(1800, 0.12, 0.46, 0.22, 0.2);
        air(940, 0.16, 0.5, 0.44, 0.18);
        pluck(164.81, 0.76, 0.27);
        pluck(329.63, 0.48, 0.61);
        return;
      case "temple":
        position.pan.linearRampToValueAtTime(0.14, now + 1.25);
        ring(220, 0.07, 4.6, 0.08, 0.025);
        ring(440.7, 0.039, 3.2, 0.08, 0.03);
        ring(659.26, 0.021, 2, 0.08);
        ring(1199.44, 0.01, 1.6, 0.08);
        air(960, 0.13, 0.31, 0.07);
        ring(220.3, 0.024, 2.2, 0.63, 0.27);
        return;
      case "post":
      case "link":
      case "bell": {
        // Columns and articles have stable pitches. Moving between ordinary
        // links picks out the next note of a short, repeating phrase.
        const key = index ?? melody[step++ % melody.length];
        const note = notes[Math.abs(Math.trunc(key)) % notes.length];
        if (cue === "bell") {
          ring(note, 0.08, 3.4, 0, 0.012);
          ring(note * 2.002, 0.032, 2.1);
          ring(note * 3.003, 0.012, 1.2);
          ring(note * 4.01, 0.006, 0.61);
          air(910, 0.083, 0.13);
          return;
        }
        pluck(note, cue === "post" ? 0.85 : 0.54);
        return;
      }
      case "key":
        air(random(1440, 2250), 0.085, 0.053, 0, 0.002);
        ring(369.99, 0.027, 0.12);
        return;
      case "eclipse":
        [146.83, 220, 293.66, 329.63, 369.99, 440, 587.33].forEach((hz, i) => {
          pluck(hz, 0.88 - i * 0.05, i * 0.13 + i * i * 0.011);
        });
        ring(293.66, 0.036, 3.4, 0.13, 0.64);
        ring(440, 0.02, 3.1, 0.45, 0.64);
        return;
      case "open":
      case "close":
      case "turn": {
        const up = cue === "open";
        air(1630, 0.098, 0.42, 0, 0.075);
        air(710, 0.13, 0.33, 0.054);
        if (cue === "turn") {
          pluck(369.99, 0.6);
          return;
        }
        pluck(up ? 220 : 440, 0.82);
        pluck(293.66, 0.62, 0.085);
        pluck(up ? 440 : 220, 0.58, 0.19);
      }
    }
  }

  return {
    wake,
    sleep,
    play,
    reading(value: boolean) {
      quiet = value;
      balance();
    },
    dispose() {
      sleep();
      window.clearTimeout(pause);
      controller.abort();
      void context.close();
    },
  };
}
