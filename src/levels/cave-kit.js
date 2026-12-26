// Pieces for building caves: closed chambers hollowed out of solid ground.

// Hollows out a chamber from x0 to x1 whose ground is at `floor`.
export const room = (x0, x1, top, floor, seed = 0) => [
  {rect: [x0, top + 5, x1 - x0, floor - top - 5], erase: true},
  // An uneven roof.
  ...Array.from({length: Math.floor((x1 - x0) / 26)}, (_, i) => ({
    blob: [x0 + 15 + i * 26, top + 10, 13, 8 + ((i * 7 + seed * 5) % 5)], erase: true, rough: 0.3, seed: seed + i,
  })),
];

// A chamber cut by masons, with a flat roof.
export const hall = (x0, x1, top, floor) => [{rect: [x0, top, x1 - x0, floor - top], erase: true}];

export const steel = (x, y, w, h = 6) => ({rect: [x, y, w, h], m: 'steel'});

// A pool sunk into a chamber's floor: the pit, and what fills it.
export const pit = (x, floor, w, d = 14) => ({rect: [x, floor, w, d], erase: true});
export const pool = (type, x, floor, w, d = 14) => ({type, x, y: floor + 4, w, h: d - 4});

export const wall = (x, top, w, floor, m = 'rock') => ({rect: [x, top, w, floor - top], m});

// A ledge in a tall cavern.
export const ledge = (x0, x1, y, m = 'rock') => ({rect: [x0, y, x1 - x0, 7], m});

// The same number of every job, with a couple more Builders.
export const kit = (n, extra = {}) => ({climb: n, glide: n, pop: n, stop: n, build: n + 2, tunnel: n, delve: n, dig: n, ...extra});
