import { note, song } from "walzerjs";

// A small, felted stamp leaves room for the reader's bronze resonance.
export default song(
  { title: "Impression", bpm: 530, bars: 1, loop: false, seed: 34 },
  {
    die: note("a3 d4 ~ ~").sound("sine").fm(0.4, 2).adsr(0.006, 0.1, 0, 0.09).gain(0.41),
    tap: note("d3 ~ ~ ~").sound("brown").bpf(630).adsr(0.002, 0.037, 0, 0.028).gain(0.33),
  },
);
