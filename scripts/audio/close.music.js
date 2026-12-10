import { note, song } from "walzerjs";

// The edge of the cover lands just after the last page.
export default song(
  { title: "Bookcloth", bpm: 380, bars: 1, loop: false, seed: 21 },
  {
    echo: note("a3 d3 ~ ~").sound("sine").adsr(0.011, 0.16, 0.09, 0.14).gain(0.34),
    leaf: note("d3 ~ ~ ~").sound("pink").bpf(1650).adsr(0.012, 0.055, 0, 0.03).gain(0.5),
    cover: note("~ d3 ~ ~").sound("triangle").lpf(640).adsr(0.003, 0.065, 0, 0.05).gain(0.34),
  },
);
