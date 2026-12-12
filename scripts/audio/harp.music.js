import { note, song } from "walzerjs";

// A short muted string under the longer harp attack gives a tactile release.
const string = note("d4 ~ ~ ~").sound("harp").room(0.28, 2.4).gain(0.8);
const bridge = note("d3 ~ ~ ~").sound("triangle").lpf(480).adsr(0.002, 0.145, 0, 0.11).gain(0.24);
const nail = note("a4 ~ ~ ~").sound("pink").bpf(1800).adsr(0.001, 0.022, 0, 0.05).gain(0.26);
export default song(
  { title: "The gold strings", bpm: 120, bars: 1, loop: false },
  { string, bridge, nail },
);
