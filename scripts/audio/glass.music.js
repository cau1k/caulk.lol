import { note, song } from "walzerjs";

// One playable D4. Keep the fundamental centered so stereo panning follows the finger.
const tap = note("d4 ~ ~ ~").sound("kalimba").gain(0.43);
const bowl = note("d4 ~ ~ ~")
  .sound("sine")
  .fm(0.49, 3.01)
  .fmdecay(0.094)
  .fmsustain(0)
  .adsr(0.003, 0.31, 0.03, 0.54)
  .room(0.44, 1.9)
  .gain(0.37);
const rim = note("a5 ~ ~ ~").sound("sine").detune(-0.025).adsr(0.002, 0.087, 0, 0.22).gain(0.084);
const breath = note("d4 ~ ~ ~").sound("pink").bpf(3850).adsr(0.001, 0.028, 0, 0.02).gain(0.15);
export default song(
  { title: "Star glass", bpm: 128, bars: 1, loop: false },
  { tap, bowl, rim, breath },
);
