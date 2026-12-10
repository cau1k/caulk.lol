import { note, song } from "walzerjs";

// Air moving through the colonnade. The fifth is bowed out of tune against the
// pedal. Leave the centre open for the hand casts and each instrument's attack.
export default song(
  { title: "The air at the Capitolium", bpm: 60, bars: 6, seed: 209, loop: false },
  {
    stone: note("d2").slow(6).sound("triangle").lpf(290).adsr(1.3, 2, 0.78, 1).gain(0.3),
    bronze: note("a2")
      .slow(3)
      .sound("sine")
      .detune(-0.07)
      .vib(0.21, 0.07)
      .adsr(2, 2, 0.48, 2)
      .gain(0.17),
    draught: note("d3").slow(2).sound("brown").lpf(950).adsr(1.6, 3, 0.62, 1.8).gain(0.64),
    east: note("~ a3 ~ e4")
      .slow(4)
      .sound("pink")
      .bpf(870)
      .adsr(1.9, 1.3, 0.2, 1.5)
      .pan(0.76)
      .room(0.4)
      .gain(0.25),
    west: note("d4 ~ ~ ~ ~ a3")
      .slow(5)
      .sound("sine")
      .fm(0.58, 2.01)
      .adsr(1.6, 1.5, 0.09, 2)
      .pan(0.24)
      .room(0.46)
      .gain(0.13),
  },
);
