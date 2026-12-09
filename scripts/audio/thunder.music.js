import { note, song } from "walzerjs";

// A distant break in the sky. The high crack dies before the low roll.
export default song(
  { title: "Thunder", bpm: 176, bars: 1, loop: false },
  {
    crack: note("d4 ~ ~ ~").sound("pink").bpf(1550).adsr(0.004, 0.09, 0, 0.05).gain(0.38),
    roll: note("d2 ~ ~ ~").sound("brown").lpf(390).adsr(0.02, 0.34, 0.18, 0.46).gain(0.8),
    root: note("d2 ~ ~ ~").sound("sine").adsr(0.02, 0.2, 0.03, 0.26).gain(0.22),
  },
);
