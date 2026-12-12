import { note, song, sound } from "walzerjs";

// Eight four-second bars plus one matching the opening. Fold the last bar over
// the first for a seamless loop with the same room tails on every pass.
const changes = "<[d2,a2] [f2,c3] [g2,d3] [d2,a2] [bb1,f2] [c2,g2] [g2,d3] [a1,e2]>";
const strings = note(changes)
  .sound("triangle")
  .lpf(395)
  .vib(0.23, 0.04)
  .adsr(1.32, 2, 0.44, 1.75)
  .gain(0.27);
const air = sound("brown").lpf(690).adsr(1.4, 2.4, 0.65, 2.22).gain(0.56);
const voices = note("<a3 c4 d4 f4 d4 g4 a3 e4>")
  .sound("voxOo")
  .adsr(1.59, 1.24, 0.48, 1.62)
  .pan(0.66)
  .room(0.55, 3.8)
  .gain(0.16);
const harp = note("<[~ a3 d4 ~] [~ ~ c4 a3] ~ [~ d4 ~ ~] ~ [~ c4 g4 ~] [~ ~ a3 d4] ~>")
  .sound("harp")
  .pan(0.32)
  .room(0.63, 3.8)
  .delay(0.24, 0.75, 0.23)
  .gain(0.18);
const dust = note("<~ ~ [a5 ~ ~ ~] ~ [~ f5 ~ ~] ~ ~ ~>")
  .sound("sine")
  .fm(0.3, 2.02)
  .adsr(0.076, 0.64, 0.11, 1.1)
  .room(0.68, 3.8)
  .pan(0.74)
  .gain(0.055);
export default song(
  { title: "Above the stacks", bpm: 60, bars: 9, loop: false, seed: 42 },
  { strings, air, voices, harp, dust },
);
