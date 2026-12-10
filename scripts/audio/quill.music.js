import { note, song } from "walzerjs";

// A brass nib scrapes across stone and leaves a lower ringing fifth behind it.
export default song(
  { title: "The quill stirs", bpm: 250, bars: 1, loop: false, seed: 19 },
  {
    scratch: note("d3 ~ a3 ~").sound("pink").bpf(1280).adsr(0.012, 0.105, 0.1, 0.09).gain(0.52),
    tip: note("d3 ~ a3 ~")
      .sound("sine")
      .fm(0.98, 2.04)
      .adsr(0.006, 0.27, 0.09, 0.22)
      .room(0.2)
      .gain(0.51),
    body: note("~ d2 ~ ~").sound("triangle").lpf(420).adsr(0.062, 0.24, 0.12, 0.2).gain(0.35),
    shear: note("d3 ~ ~ ~").sound("white").bpf(2250).adsr(0.002, 0.028, 0, 0.018).gain(0.33),
  },
);
