import { note, song, sound } from "walzerjs";

// A shower of motes with a slow low-pass sweep underneath the glints.
const wind = sound("pink ~ ~ ~").bpf(960).adsr(0.23, 0.31, 0.17, 0.44).gain(0.55);
const stars = note("d6 a5 f5 d5 a4 ~@9")
  .sound("glass")
  .room(0.44, 2.4)
  .delay(0.21, 0.28, 0.35)
  .gain(0.28);
const tail = note("[d3,a3] ~ ~ ~")
  .sound("triangle")
  .lpf(380, 0.4, 2)
  .lpattack(0.36)
  .lpdecay(0.5)
  .adsr(0.29, 0.45, 0.25, 0.77)
  .gain(0.18);
export default song({ title: "August sky", bpm: 90, bars: 1, loop: false }, { wind, stars, tail });
