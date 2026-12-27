#!/usr/bin/env node
// Explores a level to see how open it is: how many different routes win, which
// jobs they lean on, and whether some short trick beats it. Prints the shortest
// win it found for each route.
//
// It keeps a saved game for every place the crowd has got to by every route so
// far, and keeps picking one and playing on from it with semi-random choices.
//
//   node tools/explore.mjs <level-id> [--secs 60] [--seed 1] [--without dig,build] [--strip keys] [--json out.json]
//
// A route is the set of chambers (large erased rectangles) that the trundlers
// who got home had walked through.

import {writeFileSync} from 'node:fs';
import {LEVELS} from '../src/levels/index.js';
import {Game} from '../src/engine/game.js';
import {dinoAwake} from '../src/engine/dinos.js';
import {mulberry32} from '../src/engine/rng.js';
import {runSolution} from './solve.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const def = LEVELS.find(l => l.id === args[0]);
if (!def) {
  console.error(`No level ${args[0]}`);
  process.exit(2);
}
const without = opt('without', '').split(',').filter(Boolean);
const level = {...def, ...Object.fromEntries(opt('strip', '').split(',').filter(Boolean).map(k => [k, []])), skills: {...def.skills, ...Object.fromEntries(without.map(s => [s, 0]))}};
const chambers = def.terrain.filter(o => o.erase && o.rect && o.rect[2] > 50).map(o => o.rect);
const chamberAt = (px, py) => chambers.findIndex(([x, y, w, h]) => px >= x && px < x + w && py >= y && py < y + h + 2);
const JOBS = new Set(['walk', 'shrug', 'tunnel', 'delve', 'dig', 'build']);

// The jobs worth giving a creature where it stands.
function options(g, c, rng) {
  const t = g.terrain;
  const d = c.dir;
  const out = [];
  const softFloor = [-2, 0, 2].every(dx => t.removable(c.x + dx, c.y + 1, 0) && t.removable(c.x + dx, c.y + 5, 0));
  const wall = t.anySolid(c.x + d, c.y - 8, c.x + 7 * d, c.y - 6);
  const hazard = g.hazards.some(z => (z.x + (d > 0 ? 0 : z.w) - c.x) * d > 0 && (z.x + (d > 0 ? 0 : z.w) - c.x) * d < 10 && Math.abs(z.y - c.y) < 20);
  const dino = g.dinos.some(o => dinoAwake(o) && (o.x - c.x) * d > 0 && (o.x - c.x) * d < 70 && Math.abs(o.y - c.y) < 14);
  if (c.state === 'walk') {
    if (softFloor) out.push('dig', 'dig', 'delve');
    if (wall && !g.cutBlocked(c, Game.TUNNEL_CUT)) out.push('tunnel', 'tunnel', 'tunnel');
    if (wall && !c.climber) out.push('climb');
    if (hazard) out.push('build', 'build', 'build', 'build');
    if (dino) out.push('pop', 'pop', 'pop');
    if (rng() < 0.12) out.push('build');
    if (rng() < 0.04) out.push('stop');
    if (rng() < 0.05 && !c.glider) out.push('glide');
    if (rng() < 0.03) out.push('pop');
  } else if (c.state === 'shrug') {
    out.push('build', 'build');
  } else if (c.state === 'dig' && rng() < 0.15) {
    out.push('tunnel', 'delve');
  }
  return out.filter(s => g.canAssign(c, s));
}

const SHARED = new Uint32Array(level.width * (level.height ?? 160));

function copy({g, steps, seen}) {
  const n = Object.create(Game.prototype);
  Object.assign(n, g);
  n.terrain = Object.assign(Object.create(Object.getPrototypeOf(g.terrain)), g.terrain, {kind: g.terrain.kind.slice(), dirty: null});
  n.creatures = g.creatures.map(c => ({...c}));
  n.dinos = g.dinos.map(d => ({...d}));
  n.traps = g.traps.map(t => ({...t}));
  n.keys = g.keys.map(k => ({...k}));
  n.plates = g.plates.map(p => ({...p}));
  n.gates = g.gates.map(o => ({...o}));
  n.skills = {...g.skills};
  n.events = [];
  n.particles = [];
  return {g: n, steps: [...steps], seen: new Map([...seen].map(([k, v]) => [k, new Set(v)]))};
}

// Where most of the crowd is, and the chambers they came through.
function keyOf({g, seen}) {
  const n = new Map();
  // Which gates are open, and which chamber each key has been carried to.
  const locks = g.gates.map(o => (o.open ? 1 : 0)).join('') + g.keys.map(k => (k.used ? 'u' : k.holder == null ? '-' : `@${chamberAt(k.x, k.y)}`)).join('');
  for (const c of g.creatures) {
    if (!c.alive || c.state === 'stop') continue;
    const here = chamberAt(c.x, c.y);
    if (here < 0) continue;
    // Long chambers count as several places.
    const k = `${here}|${Math.floor(c.x / 90)}|${[...(seen.get(c.id) ?? [])].sort((a, b) => a - b).join('-')}|${locks}`;
    n.set(k, (n.get(k) ?? 0) + 1);
  }
  return [...n].filter(([, v]) => v >= 3).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => k);
}

// Keys picked up and plates pressed at some point in some play.
const touched = new Set();
function noteLocks(g) {
  g.keys.forEach((k, i) => k.holder != null && touched.add(`${k.lock} key ${i}`));
  g.plates.forEach((p, i) => p.down && touched.add(`${p.lock} plate ${i}`));
}

function playOn(s, rng) {
  const {g, steps, seen} = s;
  const every = 3 + Math.floor(rng() * 14);
  const more = 1 + Math.floor(rng() * 4);
  const eager = 0.1 + rng() * 0.6;
  const until = g.tick + 150 + Math.floor(rng() * 700);
  const start = steps.length;
  while (!g.done && g.tick < until) {
    if (g.tick % every === 0 && steps.length < start + more) {
      const able = g.creatures.filter(c => c.alive && JOBS.has(c.state));
      const c = rng() < 0.4 ? able.sort((a, b) => b.y - a.y)[Math.floor(rng() * Math.min(3, able.length))] : able[Math.floor(rng() * able.length)];
      if (c && (rng() < eager || c.state === 'shrug')) {
        const o = options(g, c, rng);
        if (o.length) {
          const skill = o[Math.floor(rng() * o.length)];
          steps.push({tick: g.tick, who: c.id, skill});
          g.assign(c, skill);
        }
      }
    }
    g.step();
    g.events.length = 0;
    if (g.tick % 8 === 0) {
      mark(g, seen);
      noteLocks(g);
    }
    if (g.alive + g.saved + (g.count - g.released) < g.need) return false;
  }
  return true;
}

function mark(g, seen) {
  for (const c of g.creatures) {
    if (!c.alive || c.state !== 'walk') continue;
    const i = chamberAt(c.x, c.y);
    if (i >= 0) {
      if (!seen.has(c.id)) seen.set(c.id, new Set());
      seen.get(c.id).add(i);
    }
  }
}

// The most common set of chambers among those who got home.
function routeOf(g, seen) {
  const n = new Map();
  for (const c of g.creatures) {
    if (c.fate === 'saved') {
      const k = [...(seen.get(c.id) ?? [])].sort((a, b) => a - b).join('-');
      n.set(k, (n.get(k) ?? 0) + 1);
    }
  }
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
}

// Drops every step the win does not need.
function prune(steps) {
  let best = steps;
  for (let i = best.length - 1; i >= 0; i--) {
    const fewer = best.filter((_, k) => k !== i);
    if (runSolution(level, fewer, {limit: 9000}).ok) best = fewer;
  }
  const seen = new Map();
  const res = runSolution(level, best, {trace: g => g.tick % 8 === 0 && mark(g, seen)});
  return {steps: best, saved: res.saved, route: routeOf(res.game, seen), jobs: [...new Set(best.map(s => s.skill))].sort(), shut: res.game.gates.filter(o => !o.open).map(o => o.lock)};
}

const routes = new Map();
const first = {g: new Game(level), steps: [], seen: new Map()};
first.g.terrain.color = SHARED;
const saves = new Map([['start', {s: first, tries: 0, worth: 0}]]);
const rng = mulberry32(Number(opt('seed', 1)) * 7919);
const secs = Number(opt('secs', 60));
const worth = s => s.g.alive + s.g.saved + (s.g.count - s.g.released) - s.steps.length * 0.7 - s.g.tick / 1500 + s.g.gates.filter(o => o.open).length * 3 + s.g.keys.filter(k => k.used || k.holder != null).length * 3;
let plays = 0;
let wins = 0;
for (const end = Date.now() + secs * 1000; Date.now() < end; plays++) {
  // Prefer places that have been tried less often.
  let at = null;
  const list = [...saves.values()];
  for (let i = 0; i < 4; i++) {
    const e = list[Math.floor(rng() * list.length)];
    if (!at || e.tries < at.tries) at = e;
  }
  at.tries++;
  const s = copy(at.s);
  if (!playOn(s, rng)) continue;
  if (s.g.saved > 0) {
    while (!s.g.done && s.g.tick < at.s.g.tick + 4000 && s.g.saved < s.g.need) {
      s.g.step();
      s.g.events.length = 0;
      if (s.g.tick % 8 === 0) mark(s.g, s.seen);
    }
  }
  if (s.g.saved >= s.g.need) {
    wins++;
    const key = routeOf(s.g, s.seen);
    const known = routes.get(key);
    if (known && known.steps.length <= s.steps.length) continue;
    const p = prune(s.steps);
    const old = routes.get(p.route);
    if (!old || p.steps.length < old.steps.length || (p.steps.length === old.steps.length && p.saved > old.saved)) routes.set(p.route, p);
    if (key !== p.route && !routes.has(key)) routes.set(key, {...p, steps: s.steps, dupe: true});
    continue;
  }
  if (s.g.done) continue;
  for (const key of keyOf(s)) {
    const old = saves.get(key);
    const w = worth(s);
    if (!old || w > old.worth) saves.set(key, {s, tries: old ? old.tries >> 1 : 0, worth: w});
  }
}
const all = [...routes.values()].filter(r => !r.dupe).sort((a, b) => a.steps.length - b.steps.length);
const reached = new Set([...saves.keys()].map(k => k.split('|')[0]).filter(k => k !== 'start'));
const missed = chambers.map((_, i) => String(i)).filter(i => !reached.has(i));
console.log(`${def.id} ${def.name}${without.length ? ` without ${without}` : ''}: ${plays} plays, ${wins} wins by ${all.length} routes, shortest ${all[0]?.steps.length ?? '-'} jobs, fewest kinds ${all.length ? Math.min(...all.map(r => r.jobs.length)) : '-'}, chambers never reached: ${missed.join(' ') || 'none'}`);
const locks = [...first.g.keys.map((k, i) => `${k.lock} key ${i}`), ...first.g.plates.map((p, i) => `${p.lock} plate ${i}`)];
if (locks.length) console.log(`  keys and plates never reached: ${locks.filter(l => !touched.has(l)).join(', ') || 'none'}`);
for (const r of all.slice(0, Number(opt('show', 6)))) {
  console.log(`  ${String(r.steps.length).padStart(2)} jobs, saves ${r.saved}: ${r.steps.map(s => s.skill).join(' ')}   [${r.route}]${r.shut?.length ? ` leaving shut: ${r.shut.join(' ')}` : ''}`);
}
if (opt('json')) writeFileSync(opt('json'), JSON.stringify(all));
