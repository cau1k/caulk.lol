import { note, song } from "walzerjs";

// A felted hinge settles against stone, leaving the fifth and the bass to ring.
export default song(
  { title: "The seal returns", bpm: 191, bars: 1, loop: false, seed: 21 },
  {
    edge: note("a3 ~ ~ ~").sound("triangle").lpf(770).adsr(0.015, 0.17, 0.07, 0.22).gain(0.36),
    felt: note("d3 ~ ~ ~").sound("brown").bpf(430).adsr(0.008, 0.09, 0, 0.07).gain(0.48),
    bronze: note("d3 ~ ~ ~")
      .late(0.092)
      .sound("sine")
      .fm(0.6, 1.997)
      .adsr(0.012, 0.29, 0.08, 0.47)
      .room(0.16)
      .gain(0.55),
    floor: note("d2 ~ ~ ~")
      .late(0.095)
      .sound("triangle")
      .lpf(270)
      .adsr(0.022, 0.27, 0.02, 0.29)
      .gain(0.38),
  },
);
