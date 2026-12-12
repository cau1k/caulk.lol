import { note, song } from "walzerjs";

// The archivist answers in two syllables. Vary the pitch contour on repeated taps.
const voice = note("a2@2 d3 ~@6")
  .sound("triangle")
  .fm(1.3, 2)
  .vowel("o")
  .penv(-4)
  .pdecay(0.07)
  .vib(5, 0.14)
  .adsr(0.014, 0.095, 0.26, 0.095)
  .room(0.21)
  .gain(0.59);
const vowel = note("a3@2 d4 ~@6")
  .sound("sine")
  .fm(1.45, 2)
  .vowel("e")
  .adsr(0.025, 0.12, 0.14, 0.08)
  .gain(0.16);
const throat = note("a2@2 d3 ~@6").sound("sine").adsr(0.015, 0.1, 0.4, 0.08).gain(0.27);
export default song({ title: "Hm?", bpm: 204, bars: 1, loop: false }, { voice, vowel, throat });
