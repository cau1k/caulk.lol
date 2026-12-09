import { note, song } from "walzerjs";

// A rising bronze fifth, followed by the discharge and a short floor-shaking tail.
export default song(
  { title: "Tonans", bpm: 192, bars: 1, loop: false },
  {
    bronze: note("d3 a3 d4 ~")
      .sound("triangle")
      .fm(0.7, 2)
      .adsr(0.005, 0.18, 0.02, 0.12)
      .gain(0.44),
    flash: note("~ d4 ~ ~").sound("white").bpf(2400).adsr(0.004, 0.16, 0, 0.11).gain(0.4),
    roll: note("~ d2 ~ ~").sound("brown").lpf(380).adsr(0.025, 0.38, 0.06, 0.32).gain(0.84),
  },
);
