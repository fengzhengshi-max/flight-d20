// world.js — the valley Dawn Ring Run is flown over: ring gates, the home
// runway, and the landmarks that make the terrain recognisable from the air.

// One gate every 900 m. Lateral offsets and heights wander so the pilot must
// bank and climb rather than hold one line; the last gate lines up the runway.
export const RING_GATES = [
  { z: 900,  x: 0,    alt: 180, r: 62 },
  { z: 1800, x: -140, alt: 240, r: 58 },
  { z: 2700, x: 150,  alt: 150, r: 56 },
  { z: 3600, x: 40,   alt: 300, r: 54 },
  { z: 4500, x: -190, alt: 210, r: 52 },
  { z: 5400, x: 180,  alt: 330, r: 50 },
  { z: 6300, x: -60,  alt: 190, r: 48 },
  { z: 7200, x: 0,    alt: 150, r: 46 },
];

export const RUNWAY = { z: 8200, length: 1400, width: 90, heading: 360 };
export const COURSE_END = RUNWAY.z + RUNWAY.length;

// Peaks flanking the valley, drawn as layered silhouettes. `side` is -1 for
// the west ridge, +1 for the east; heights are in metres of screen drama.
export const PEAKS = [
  { side: -1, at: 0.02, h: 210, w: 0.34 }, { side: -1, at: 0.16, h: 300, w: 0.30 },
  { side: -1, at: 0.34, h: 240, w: 0.36 }, { side: -1, at: 0.55, h: 340, w: 0.32 },
  { side: -1, at: 0.76, h: 260, w: 0.38 }, { side: -1, at: 0.95, h: 320, w: 0.30 },
  { side: 1,  at: 0.08, h: 260, w: 0.32 }, { side: 1,  at: 0.27, h: 330, w: 0.34 },
  { side: 1,  at: 0.46, h: 230, w: 0.30 }, { side: 1,  at: 0.64, h: 310, w: 0.36 },
  { side: 1,  at: 0.84, h: 250, w: 0.32 }, { side: 1,  at: 1.00, h: 300, w: 0.34 },
];

// Field colours cycle along the course so speed reads off the ground.
export const FIELD_TONES = ['#7fae4c', '#a8bf57', '#5d9440', '#c2b25e', '#6da34a', '#8fb84f'];

// Deterministic pseudo-random from an integer seed, for trees and clouds that
// must sit still between frames.
export function hash01(n) {
  let x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

// The river bends through the valley floor; its centre at course distance z.
export function riverCentreX(z) {
  return Math.sin(z * 0.00045) * 260 + Math.sin(z * 0.0013) * 70;
}

export function nextGate(gates, z) {
  return gates.find((g) => !g.done && !g.missed && g.z > z - 40) || null;
}
