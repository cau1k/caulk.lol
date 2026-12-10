import { note, song } from "walzerjs";

// A thick lyre string is struck first. Two sympathetic strings climb into the reader chord.
export default song(
  { title: "Bronze strings", bpm: 250, bars: 1, loop: false, seed: 27 },
  {
    string: note("d3 a3 d4 ~")
      .sound("triangle")
      .fm(0.85, 2.006)
      .lpf(1870)
      .adsr(0.006, 0.2, 0.06, 0.25)
      .room(0.2)
      .gain(0.59),
    bridge: note("d2 ~ ~ ~").sound("sine").adsr(0.008, 0.31, 0.08, 0.28).gain(0.38),
    spark: note("d4 ~ ~ ~").sound("pink").hpf(700).lpf(2600).adsr(0.001, 0.033, 0, 0.02).gain(0.52),
    overtone: note("~ ~ a4 ~").sound("sine").adsr(0.015, 0.15, 0, 0.24).gain(0.14),
  },
);
