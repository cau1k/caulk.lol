// Reserve the entire sweep from either book before playing the first vowel.
export const speechLead = 1.12;

type Cue = {
  lift: number;
  turn: number;
  reach: number;
  idle: boolean;
  speaking: boolean;
  jaw: number;
};

function joint() {
  let position = 0;
  let speed = 0;
  let acceleration = 0;
  return {
    get position() {
      return position;
    },
    // Reorient the axis while preserving motion through a change of path.
    reverse() {
      position *= -1;
      speed *= -1;
      acceleration *= -1;
    },
    advance(dt: number, target: number, rate: number) {
      // Three critically damped stages in closed form. Position, velocity
      // and acceleration stay continuous if a pointer reverses mid-turn.
      const offset = position - target;
      const linear = speed + rate * offset;
      const quadratic = (acceleration + rate * (speed + linear)) / 2;
      const decay = Math.exp(-rate * dt);
      const distance = (offset + dt * (linear + quadratic * dt)) * decay;
      speed = (linear + 2 * quadratic * dt) * decay - rate * distance;
      acceleration = 2 * quadratic * decay - rate * (2 * speed + rate * distance);
      position = target + distance;
      return position;
    },
  };
}

export function posture() {
  const gaze = joint();
  const fingers = joint();
  let raised = true;
  let side = 0;
  let curved = false;
  let accent = 0;

  function advance(dt: number, { lift, turn, reach, idle, speaking, jaw }: Cue) {
    const up = speaking || lift > 0;
    if (!speaking) accent = 0;
    if (speaking && (jaw > 0.1 || accent > 0)) accent = Math.min(1, accent + dt / 1.72);
    const stress = Math.sin(Math.PI * accent) ** 2;
    const pitch = speaking ? 39.9 - 5.3 * stress : lift;
    const flex = fingers.advance(dt, speaking ? 0.34 + 0.56 * stress : reach, idle ? 3.1 : 4.6);

    // Use one travel coordinate during a sweep. Negative means toward the
    // book, positive means up to the reader. The central 24 units follow
    // a rounded corner in Blender when there's room for the complete arc.
    if (!side && raised !== up) {
      side = Math.sign(raised ? turn : gaze.position) || 1;
      curved = Math.abs(gaze.position) >= 12 && (raised ? Math.abs(turn) : pitch) >= 12;
      if (!raised && side > 0) gaze.reverse();
    }
    let goal = up ? pitch : turn;
    if (side) {
      const exit = curved ? 12.1 : 0.1;
      goal = up ? Math.max(exit, pitch) : -Math.max(exit, turn * side);
    }
    const distance = gaze.advance(dt, goal, speaking ? 7.6 : idle ? 3.9 : 7.1);
    if (side && curved && Math.abs(distance) < 12) {
      // Match the two quadratic paths in attention.py. The sign identifies
      // the departing book and the magnitude is progress along its arc.
      const t = (distance + 12) / 24;
      return { raised: true, pose: 12 * t * t, arc: side * t, flex };
    }
    if (side) {
      raised = distance >= 0;
      if (!raised && side > 0) gaze.reverse();
      side = 0;
    }
    return { raised, pose: gaze.position, flex, arc: 0 };
  }

  return { advance };
}
