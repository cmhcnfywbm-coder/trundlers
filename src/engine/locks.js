// Keys, plates and gates.
//
// Every gate carries an emblem: sun, moon, leaf or star. It is as tough as
// steel until something with the same emblem opens it:
//
//   keys:   [{lock: 'sun', x, y}]          the first trundler to reach it picks it
//                                          up, and opens any sun gate it touches
//   plates: [{lock: 'sun', x, y}]          one footstep opens every sun gate
//   gates:  [{lock: 'sun', x, y, w, h}]    tall ones bar a passage, and flat ones
//                                          are trapdoors
//
// A key whose carrier comes to grief, or goes home, returns to where it lay.

import {AIR, STEEL} from './constants.js';

export const LOCKS = {
  sun: {light: '#ffe27a', main: '#ffb52e', dark: '#8a5210'},
  moon: {light: '#c3e4ff', main: '#5aa6ff', dark: '#1f4a94'},
  leaf: {light: '#c5f59a', main: '#5cc84e', dark: '#1f6b34'},
  star: {light: '#ffc9ee', main: '#ef6cc4', dark: '#862a72'},
};

// Seven by seven, so that they read without relying on colour.
export const EMBLEMS = {
  sun: ['#..#..#', '.#...#.', '..###..', '#.###.#', '..###..', '.#...#.', '#..#..#'],
  moon: ['..###..', '.##....', '##.....', '##.....', '##.....', '.##...#', '..####.'],
  leaf: ['.....##', '..####.', '.#####.', '.####..', '.###...', '.#.....', '#......'],
  star: ['...#...', '...#...', '..###..', '#######', '.#####.', '.##.##.', '#.....#'],
};

const REACH = 5;
const LEAVING = new Set(['splat', 'drown', 'burn', 'exit']);

export const makeKey = k => ({lock: k.lock, x: k.x, y: k.y, homeX: k.x, homeY: k.y, holder: null, used: false});
export const makePlate = p => ({lock: p.lock, x: p.x, y: p.y, down: false});
export const makeGate = g => ({lock: g.lock, x: g.x, y: g.y, w: g.w, h: g.h, open: false});

const rgb = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));

// The colour of a gate's pixel: iron bars in a frame, with the emblem on a boss.
export function gateColor(g, x, y) {
  const c = LOCKS[g.lock];
  const dx = x - g.x;
  const dy = y - g.y;
  const ex = dx - ((g.w - 7) >> 1);
  const ey = dy - ((g.h - 7) >> 1);
  if (ex >= -2 && ex <= 8 && ey >= -2 && ey <= 8) {
    if (EMBLEMS[g.lock][ey]?.[ex] === '#') {
      return rgb(c.light);
    }
    return ex === -2 || ey === -2 || ex === 8 || ey === 8 ? rgb(c.main) : rgb(c.dark);
  }
  if (dx === 0 || dy === 0 || dx === g.w - 1 || dy === g.h - 1) {
    return rgb(c.main);
  }
  const along = g.w > g.h ? dx : dy;
  const across = g.w > g.h ? dy : dx;
  if (along % 9 === 0) {
    return [126, 132, 150];
  }
  return across % 4 === 1 ? [168, 176, 194] : across % 4 === 2 ? [98, 104, 124] : [34, 34, 48];
}

export function paintGate(terrain, g, pack) {
  for (let y = g.y; y < g.y + g.h; y++) {
    for (let x = g.x; x < g.x + g.w; x++) {
      if (x >= 0 && y >= 0 && x < terrain.w && y < terrain.h) {
        terrain.kind[y * terrain.w + x] = STEEL;
        terrain.color[y * terrain.w + x] = pack(gateColor(g, x, y));
      }
    }
  }
}

function openGate(game, g) {
  const t = game.terrain;
  g.open = true;
  for (let y = Math.max(0, g.y); y < Math.min(t.h, g.y + g.h); y++) {
    for (let x = Math.max(0, g.x); x < Math.min(t.w, g.x + g.w); x++) {
      t.kind[y * t.w + x] = AIR;
      t.color[y * t.w + x] = 0;
      t.touch(x, y);
      if ((x * 7 + y * 13) % 9 === 0) {
        game.particles.push({
          x, y,
          vx: ((x * 31 + y * 17) % 21 - 10) / 8,
          vy: -((x * 13 + y * 29) % 17) / 7,
          life: 14 + ((x * 5 + y * 3) % 16),
          color: (x + y) % 2 ? LOCKS[g.lock].main : LOCKS[g.lock].light,
        });
      }
    }
  }
  game.emit('gate', g.x, g.y);
}

export function stepLocks(game) {
  for (const p of game.plates) {
    if (p.down) {
      continue;
    }
    if (game.creatures.some(c => c.alive && !LEAVING.has(c.state) && Math.abs(c.x - p.x) <= 4 && c.y >= p.y - 3 && c.y <= p.y + 2)) {
      p.down = true;
      game.emit('plate', p.x, p.y);
      for (const g of game.gates) {
        if (!g.open && g.lock === p.lock) {
          openGate(game, g);
        }
      }
    }
  }
  for (const k of game.keys) {
    if (k.used) {
      continue;
    }
    if (game.gates.every(g => g.open || g.lock !== k.lock)) {
      k.used = true;
      k.holder = null;
      continue;
    }
    if (k.holder == null) {
      const c = game.creatures.find(o => o.alive && !LEAVING.has(o.state) && Math.abs(o.x - k.x) <= REACH && o.y >= k.y - 6 && o.y <= k.y + 8 && !game.keys.some(q => q.holder === o.id));
      if (c) {
        k.holder = c.id;
        game.emit('key', k.x, k.y);
      }
      continue;
    }
    const c = game.creatures[k.holder];
    if (!c.alive || LEAVING.has(c.state)) {
      k.holder = null;
      k.x = k.homeX;
      k.y = k.homeY;
      game.emit('keyback', k.x, k.y);
      continue;
    }
    k.x = c.x;
    k.y = c.y;
    for (const g of game.gates) {
      if (!g.open && g.lock === k.lock && c.x >= g.x - REACH && c.x < g.x + g.w + REACH && c.y >= g.y - 1 && c.y <= g.y + g.h + 2) {
        openGate(game, g);
      }
    }
  }
}
