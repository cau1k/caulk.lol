import { note, song, sound } from "walzerjs";

// A latch, paper rushing past, then the two cards separate into opposite stereo channels.
const latch = sound("rimclick ~ ~ ~").speed(0.7).gain(0.7);
const paper = sound("pink ~ ~ ~")
  .lpf(460, 1, 3)
  .lpattack(0.21)
  .lpdecay(0.3)
  .adsr(0.18, 0.4, 0.04, 0.28)
  .gain(0.54);
const pulse = note("d2 ~ ~ ~")
  .sound("sine")
  .penv(17)
  .pdecay(0.12)
  .adsr(0.002, 0.4, 0.12, 0.45)
  .gain(0.61);
const harp = note("[d3 a3 d4 f4] [a4 d5] ~ ~")
  .sound("harp")
  .room(0.52, 2.4)
  .pan("0.5 0.26 0.74 0.5")
  .gain(0.5);
const choir = note("[d3,a3,f4] ~ ~ ~")
  .late(0.09)
  .sound("voxOo")
  .adsr(0.24, 0.44, 0.11, 0.72)
  .room(0.4, 2.4)
  .gain(0.19);
const seals = note("d5 a5 ~@10")
  .late(0.15)
  .sound("sine")
  .fm(0.35, 2.012)
  .adsr(0.002, 0.2, 0.02, 0.48)
  .pan("0.18 0.18 0.18 0.8 ~@8")
  .room(0.4, 2.4)
  .gain(0.14);
export default song(
  { title: "Turn the key", bpm: 90, bars: 1, loop: false },
  { latch, paper, pulse, harp, choir, seals },
);
