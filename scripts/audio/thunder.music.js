import { note, song } from "walzerjs";

// Air tearing beside the player. The return stroke follows a quarter-second later.
export default song(
  {
    title: "Return stroke",
    bpm: 110,
    bars: 1,
    loop: false,
    seed: 251,
    master: { gain: 2.0, limiter: "soft", ceiling: -4 },
  },
  {
    split: note("d3 ~ ~ ~")
      .sound("white")
      .hpf(560)
      .lpf(5300)
      .adsr(0.001, 0.039, 0, 0.032)
      .gain(1.24),
    splinter: note("d3 ~ ~ ~")
      .late(0.018)
      .sound("pink")
      .bpf(1880)
      .adsr(0.001, 0.07, 0, 0.055)
      .gain(0.78),
    report: note("d2 ~ ~ ~").sound("brown").bpf(430).adsr(0.005, 0.21, 0.09, 0.35).gain(1.75),
    returnStroke: note("d3 ~ ~ ~")
      .late(0.124)
      .sound("pink")
      .hpf(260)
      .lpf(2100)
      .adsr(0.003, 0.065, 0.02, 0.12)
      .gain(0.69),
    roll: note("d2 ~ ~ ~")
      .late(0.07)
      .sound("brown")
      .lpf(395)
      .adsr(0.052, 0.52, 0.29, 0.66)
      .gain(2.1),
    hills: note("~ d2 ~ ~")
      .sound("brown")
      .bpf(230)
      .adsr(0.14, 0.42, 0.15, 0.54)
      .room(0.26)
      .gain(0.78),
  },
);
