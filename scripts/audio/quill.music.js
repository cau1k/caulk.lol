import { note, song } from "walzerjs";

// The nib scratches across the same rising fifth that rings in the lyre.
export default song(
  { title: "Nib of Mercury", bpm: 288, bars: 1, seed: 19, loop: false },
  {
    barb: note("d4 ~ a4 ~").sound("pink").bpf(2100).adsr(0.024, 0.09, 0.1, 0.12).gain(0.56),
    nib: note("d5 ~ a5 ~").sound("sine").fm(1.1, 2.02).adsr(0.004, 0.16, 0.06, 0.16).gain(0.25),
    air: note("~ a3 ~ ~").sound("triangle").lpf(620).adsr(0.063, 0.18, 0.11, 0.16).gain(0.25),
  },
);
