import { note, song } from "walzerjs";

// Two leaves slipping apart, then a little resonance from the binding.
export default song(
  { title: "On the desk", bpm: 480, bars: 1, loop: false, seed: 13 },
  {
    cloth: note("d3 ~ ~ ~").sound("pink").bpf(1450).adsr(0.025, 0.092, 0.03, 0.07).gain(0.54),
    paper: note("~ d4 ~ ~").sound("white").bpf(2900).adsr(0.018, 0.075, 0, 0.04).gain(0.32),
    spine: note("~ a3 ~ ~").sound("triangle").lpf(800).adsr(0.003, 0.09, 0, 0.06).gain(0.23),
  },
);
