// A full turn needs roughly half a second to return to the knuckles,
// then another half to reach the talking poses in the Blender strip.
export const speechLead = 1.12;

type Cue = {
  lift: number;
  turn: number;
  reach: number;
  idle: boolean;
  speaking: boolean;
  jaw: number;
};

export function posture() {
  let pose = 0;
  let speed = 0;
  let raised = true;
  let flex = 0;
  let accent = 0;

  function advance(dt: number, { lift, turn, reach, idle, speaking, jaw }: Cue) {
    const up = speaking || lift > 0;
    // Both strips meet where the chin rests on the hand. Slow down through
    // this pose before switching axes, even on a rapid pointer reversal.
    if (raised !== up && Math.abs(pose) < 0.45) {
      raised = up;
      speed = pose = 0;
    }

    // One slow dip and release per phrase. Only the mandible follows
    // individual vowels. Hold eye contact through the tail of the voice.
    if (!speaking) accent = 0;
    if (speaking && (jaw > 0.1 || accent > 0)) accent = Math.min(1, accent + dt / 1.72);
    const emphasis = Math.sin(Math.PI * accent) ** 2;
    let goal = raised ? lift : turn;
    let damping = idle ? 2.65 : 5.25;
    if (speaking) {
      goal = 40.8 - 6.5 * emphasis;
      damping = 7.25;
    }
    if (raised !== up) {
      goal = 0;
      damping = speaking ? 11.8 : idle ? 4.6 : 8.2;
    }

    // Closed-form critical damping keeps velocity continuous as targets
    // change. A separate, slower hand follows the larger gestures.
    const distance = pose - goal;
    const momentum = speed + damping * distance;
    const decay = Math.exp(-damping * dt);
    pose = goal + (distance + momentum * dt) * decay;
    speed = (speed - damping * momentum * dt) * decay;
    const fingers = speaking ? 0.38 + 0.52 * emphasis : reach;
    flex += (fingers - flex) * (1 - Math.exp(-dt * 2.45));
    return { raised, pose, flex };
  }

  return { advance };
}
