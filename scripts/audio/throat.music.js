import { note, song } from "walzerjs";

// Offline carrier. voice.py shapes the beating of the two low reeds to each Latin syllable.
export default song(
  { title: "The bronze throat", bpm: 80, bars: 1, loop: false, seed: 71 },
  {
    folds: note("d2")
      .sound("sawtooth")
      .fm(0.81, 0.5)
      .lpf(560)
      .vib(4, 0.12)
      .adsr(0.01, 0.1, 0.83, 0.18)
      .gain(0.72),
    falseFold: note("a1")
      .sound("triangle")
      .fm(0.9, 1.51)
      .lpf(430)
      .adsr(0.01, 0.1, 0.79, 0.2)
      .gain(0.62),
    breath: note("d3").sound("brown").bpf(880).adsr(0.016, 0.12, 0.65, 0.16).gain(0.36),
  },
);
