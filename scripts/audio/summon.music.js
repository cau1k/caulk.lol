import { note, song } from "walzerjs";

// The hand catches the initial arc. A bronze fifth rises out of the rebound.
export default song(
  { title: "Tonans", bpm: 159, bars: 1, loop: false, seed: 63 },
  {
    arc: note("d3 ~ ~ ~").sound("white").hpf(550).lpf(3350).adsr(0.001, 0.047, 0, 0.026).gain(0.66),
    charge: note("d2 a2 d3 ~")
      .sound("triangle")
      .fm(0.78, 2)
      .lpf(1350)
      .adsr(0.013, 0.25, 0.05, 0.24)
      .room(0.2)
      .gain(0.56),
    chest: note("d2 ~ ~ ~").sound("brown").lpf(490).adsr(0.025, 0.37, 0.16, 0.43).gain(0.91),
    echo: note("d3 ~ ~ ~").late(0.19).sound("pink").bpf(960).adsr(0.003, 0.09, 0, 0.16).gain(0.39),
  },
);
