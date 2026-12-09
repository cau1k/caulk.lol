import { note, song } from "walzerjs";

// A little arc crosses the strings, then the bronze seal opens on the fifth.
export default song(
  { title: "Invoke", bpm: 288, bars: 1, loop: false },
  {
    arc: note("a5 ~ ~ ~").sound("pink").bpf(2900).adsr(0.002, 0.08, 0, 0.04).gain(0.37),
    wire: note("d4 a4 e5 ~").sound("triangle").fm(1.3, 2).adsr(0.005, 0.13, 0.08, 0.15).gain(0.41),
    seal: note("~ ~ d3 ~").sound("sine").adsr(0.01, 0.2, 0.15, 0.17).gain(0.42),
  },
);
