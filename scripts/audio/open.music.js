import { note, song } from "walzerjs";

// Bronze leaves part on a low open fifth. The ninth arrives after the hinge.
export default song(
  { title: "The seal yields", bpm: 154, bars: 1, loop: false, seed: 13 },
  {
    hinge: note("d3 ~ ~ ~").sound("pink").bpf(620).adsr(0.015, 0.1, 0.03, 0.08).gain(0.32),
    bell: note("d3 ~ ~ ~")
      .sound("sine")
      .fm(0.86, 2.003)
      .adsr(0.012, 0.5, 0.18, 0.58)
      .room(0.23)
      .gain(0.57),
    bowl: note("d2").sound("triangle").lpf(310).adsr(0.06, 0.54, 0.04, 0.28).gain(0.43),
    fifth: note("a3 ~ ~ ~")
      .late(0.048)
      .sound("sine")
      .adsr(0.025, 0.45, 0.1, 0.42)
      .room(0.2)
      .gain(0.35),
    air: note("~ e4 ~ ~").sound("sine").adsr(0.12, 0.4, 0.06, 0.34).room(0.28).gain(0.15),
  },
);
