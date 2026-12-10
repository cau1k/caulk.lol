import { note, song } from "walzerjs";

// The first eighth of the bar is silent. Light crosses the colonnade before the muffled pressure wave.
export default song(
  {
    title: "Beyond the colonnade",
    bpm: 84,
    bars: 1,
    loop: false,
    seed: 307,
    master: { gain: 3.2, limiter: "soft", ceiling: -9 },
  },
  {
    bank: note("d2 ~ ~ ~")
      .late(0.125)
      .sound("brown")
      .lpf(470)
      .adsr(0.048, 0.53, 0.28, 0.62)
      .gain(1.12),
    ridge: note("d2 ~ ~ ~")
      .late(0.143)
      .sound("pink")
      .bpf(690)
      .adsr(0.035, 0.16, 0.03, 0.18)
      .gain(0.38),
    ridgeEcho: note("~ d2 ~ ~")
      .late(0.08)
      .sound("brown")
      .bpf(340)
      .adsr(0.17, 0.56, 0.12, 0.63)
      .room(0.29)
      .gain(0.78),
    valley: note("~ ~ d2 ~").sound("brown").lpf(210).adsr(0.24, 0.38, 0.06, 0.49).gain(0.55),
  },
);
