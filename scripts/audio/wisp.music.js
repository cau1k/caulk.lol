import { note, song } from "walzerjs";

// Airy, pitch-bent lead contrasting with the short percussive glass notes.
const pipe = note("d4 ~ ~ ~")
  .sound("sine")
  .penv(-5)
  .pdecay(0.065)
  .vib(5, 0.13)
  .adsr(0.03, 0.24, 0.26, 0.24)
  .room(0.44, 1.9)
  .gain(0.29);
const air = note("a4 ~ ~ ~").sound("pink").bpf(1500, 2).adsr(0.017, 0.15, 0.18, 0.13).gain(0.22);
const shimmer = note("d5 ~ ~ ~")
  .sound("triangle")
  .detune(0.11)
  .adsr(0.05, 0.12, 0.08, 0.29)
  .gain(0.059);
export default song({ title: "Wisp", bpm: 150, bars: 1, loop: false }, { pipe, air, shimmer });
