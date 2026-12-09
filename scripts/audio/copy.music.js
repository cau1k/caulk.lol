import { note, song } from "walzerjs";

// Two strokes of a brass nib. The second note resolves the first.
export default song(
  { title: "Nib", bpm: 720, bars: 1, loop: false, seed: 34 },
  {
    nib: note("a4 d5 ~ ~").sound("sine").fm(0.4, 2).adsr(0.003, 0.063, 0, 0.045).gain(0.22),
  },
);
