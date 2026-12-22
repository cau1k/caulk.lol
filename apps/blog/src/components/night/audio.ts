export type Cue =
  | "link"
  | "post"
  | "open"
  | "close"
  | "key"
  | "bell"
  | "thunder"
  | "eclipse"
  | "ember"
  | "turn";

const notes = [196, 233.08, 293.66, 392, 440, 466.16, 587.33];
const cooldown: Partial<Record<Cue, number>> = {
  key: 0.034,
  bell: 0.78,
  thunder: 1.8,
  eclipse: 2.5,
  ember: 0.17,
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
    speak(id: string) {
      engine?.speak(id);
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
  const speech = context.createGain();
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
  speech.connect(bus);

  // One shared stone nave. Independent diffuse reflections in each ear, with
  // a little pre-delay so consonants and the attacks of keys remain distinct.
  const hiss = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
  const samples = hiss.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = random(-1, 1);
  const hall = context.createConvolver();
  const tail = context.createBuffer(2, Math.floor(context.sampleRate * 2.6), context.sampleRate);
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
  wet.gain.value = 0.24;
  fx.connect(hall).connect(wet).connect(bus);
  speech.connect(hall);

  const controller = new AbortController();
  const assets = new Map<string, Promise<AudioBuffer>>();
  function load(path: string) {
    const saved = assets.get(path);
    if (saved) return saved;
    const download = fetch(path, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Sound ${path}: HTTP ${response.status}`);
        return context.decodeAudioData(await response.arrayBuffer());
      })
      .catch((error: unknown) => {
        assets.delete(path);
        throw error;
      });
    assets.set(path, download);
    return download;
  }

  let active = false;
  let speaking = false;
  let narration = 0;
  let voice: AudioBufferSourceNode | undefined;
  let generation = 0;
  let pause: number | undefined;
  let loop: AudioBufferSourceNode | undefined;
  const stamps = new Map<Cue, number>();
  const playing = new Set<AudioScheduledSourceNode>();

  function balance() {
    const now = context.currentTime;
    const ease = speaking ? 0.045 : 0.28;
    if (loop) music.gain.setTargetAtTime((quiet ? 0.32 : 0.79) * (speaking ? 0.3 : 1), now, ease);
    fx.gain.setTargetAtTime((quiet ? 0.58 : 1) * (speaking ? 0.38 : 1), now, ease);
    speech.gain.setTargetAtTime(quiet ? 0.53 : 0.88, now, 0.06);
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
      const [, buffer] = await Promise.all([resume, load("/media/night/dusk.mp3")]);
      if (!active || ticket !== generation) return;
      if (!loop) {
        loop = context.createBufferSource();
        loop.buffer = buffer;
        loop.loop = true;
        // WebKit on Linux retains one frame of LAME padding. See dusk.py.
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
    active = speaking = false;
    generation++;
    narration++;
    voice = undefined;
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

  function speak(id: string) {
    if (!active || !/^[a-z]+$/.test(id)) return;
    // Only the latest epitaph may speak, even if its file arrives first.
    const ticket = ++narration;
    if (voice) {
      speech.gain.setTargetAtTime(0, context.currentTime, 0.009);
      voice.stop(context.currentTime + 0.05);
      voice = undefined;
    }
    speaking = true;
    function release() {
      if (ticket !== narration) return;
      voice = undefined;
      speaking = false;
      balance();
    }
    void load(`/media/skills/${id}.mp3`)
      .then((buffer) => {
        if (ticket !== narration) return;
        voice = context.createBufferSource();
        voice.buffer = buffer;
        voice.connect(speech);
        voice.addEventListener("ended", release, { once: true });
        balance();
        trigger(voice, context.currentTime + 0.072, buffer.duration);
      })
      .catch((error: unknown) => {
        if (ticket !== narration) return;
        release();
        console.error("Could not play the recording", error);
      });
  }

  function play(cue: Cue, pan: number, index = Math.floor(random(0, 4))) {
    if (!active) return;
    const now = context.currentTime;
    if (now - (stamps.get(cue) ?? -Infinity) < (cooldown[cue] ?? 0.08)) return;
    stamps.set(cue, now);
    const position = context.createStereoPanner();
    position.pan.value = Math.max(-1, Math.min(1, pan)) * 0.78;
    position.connect(fx);
    const tune = random(0.992, 1.008);
    const note = notes[Math.abs(Math.trunc(index)) % notes.length] * tune;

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
      string.frequency.value = hz;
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

    switch (cue) {
      case "post":
      case "link": {
        const key = cue === "post" ? note : notes[Math.floor(random(2, 6))] * tune;
        const weight = cue === "post" ? 1 : 0.58;
        ring(key, 0.083 * weight, 0.94);
        ring(key * 2.01, 0.039 * weight, 0.63);
        ring(key * 3.94, 0.012 * weight, 0.24);
        air(1460, 0.073 * weight, 0.086);
        return;
      }
      case "key":
        air(random(1600, 3600), 0.13, 0.046, 0, 0.001);
        ring(random(340, 470), 0.038, 0.092);
        air(930, 0.064, 0.058, 0.024);
        return;
      case "ember":
        air(4320, 0.12, 0.046, 0, 0.001);
        ring(note * 3, 0.017, 0.4, 0.008);
        air(2890, 0.085, 0.084, random(0.05, 0.15));
        return;
      case "bell": {
        const casting = [196, 146.83, 233.08][Math.abs(Math.trunc(index)) % 3];
        for (const [ratio, level, time] of [
          [0.501, 0.095, 5.4],
          [1, 0.107, 4.2],
          [1.004, 0.043, 3.8],
          [1.196, 0.062, 2.9],
          [1.487, 0.036, 2.6],
          [2.001, 0.06, 2.2],
          [2.72, 0.024, 1.4],
          [3.86, 0.018, 0.84],
          [5.37, 0.012, 0.43],
        ]) {
          ring(casting * ratio * tune, level, time + 0.44, 0, 0.022);
        }
        air(590, 0.24, 0.34);
        return;
      }
      case "thunder": {
        const lag = random(0.36, 0.71);
        air(1110, 0.18, 0.42, lag);
        air(189, 0.81, 2.3, lag, 0.045);
        air(91, 1.44, 3.5, lag + 0.08, 0.24);
        air(127, 0.76, 2.1, lag + 0.77, 0.16);
        air(1420, 0.041, 3.4, lag + 0.55, 0.39);
        // Rain on the stone follows the pressure wave.
        air(4200, 0.025, 3.55, lag + 0.36, 0.83);
        for (let i = 0; i < 8; i++) {
          air(random(1200, 4100), random(0.016, 0.05), 0.072, lag + random(0.52, 2.14));
        }
        ring(49 * tune, 0.118, 2.65, lag, 0.15);
        ring(71 * tune, 0.063, 2.24, lag + 0.38, 0.17);
        return;
      }
      case "eclipse":
        air(401, 0.25, 3.5, 0, 1.1);
        ring(73.42, 0.117, 4.7, 0, 0.56);
        ring(110, 0.081, 4.2, 0.16, 0.65);
        ring(220.91, 0.053, 3.7, 0.24, 0.74);
        ring(233.08, 0.034, 3.1, 0.51, 0.82);
        return;
      case "open":
      case "close":
      case "turn": {
        const up = cue === "open";
        const speed = cue === "turn" ? 0.6 : 1;
        air(1680, 0.123, 0.54 * speed, 0, 0.105 * speed);
        air(730, 0.16, 0.41 * speed, 0.063);
        ring(98 * tune, 0.085, 1.2 * speed, up ? 0 : 0.1);
        if (cue === "turn") return;
        ring(up ? 146.83 : 220, 0.066, 0.93);
        ring(up ? 220 : 146.83, 0.049, 1.31, 0.12);
      }
    }
  }

  return {
    wake,
    sleep,
    speak,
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
