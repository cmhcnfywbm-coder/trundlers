import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync, statSync} from 'node:fs';
import {join} from 'node:path';
import {runSolution} from '../tools/solve.mjs';
import {releaseInterval} from '../src/engine/constants.js';

const flat = (extra = {}) => ({
  id: 't',
  name: 'Test',
  theme: 'meadow',
  width: 640,
  count: 1,
  need: 0,
  rate: 50,
  time: 5,
  skills: {climb: 9, glide: 9, pop: 9, stop: 9, build: 9, tunnel: 9, delve: 9, dig: 9},
  entrances: [{x: 30, y: 70}],
  exits: [{x: 630, y: 119}],
  terrain: [{rect: [0, 120, 640, 40], m: 'earth'}],
  ...extra,
});

// Runs a level and returns each creature's state changes.
function history(def, steps) {
  const seen = [];
  const last = new Map();
  const res = runSolution(def, steps, {
    trace: g => {
      for (const c of g.creatures) {
        const key = c.alive ? c.state : `gone:${c.fate}`;
        if (last.get(c.id) !== key) {
          last.set(c.id, key);
          seen.push({id: c.id, state: key, x: c.x, y: c.y, dir: c.dir});
        }
      }
    },
  });
  return {res, seen};
}

test('a builder lays twelve bricks and ends twelve pixels up', () => {
  const {seen} = history(flat(), [{who: 0, x: 60, skill: 'build'}]);
  const shrug = seen.find(s => s.state === 'shrug');
  assert.deepEqual([shrug.x, shrug.y], [84, 107]);
});

test('a fall of more than sixty pixels is fatal, and a glider survives it', () => {
  const high = {terrain: [{rect: [0, 30, 100, 10], m: 'rock'}, {rect: [0, 150, 640, 10], m: 'earth'}], entrances: [{x: 30, y: 10}], exits: [{x: 630, y: 149}]};
  const {seen} = history(flat(high), []);
  assert.ok(seen.some(s => s.state === 'splat'));
  const glided = history(flat(high), [{who: 0, state: 'walk', skill: 'glide'}]);
  assert.ok(!glided.seen.some(s => s.state === 'splat'));
  assert.equal(glided.res.saved, 1);
});

test('a tunneler stops at steel and at one-way walls facing the other way', () => {
  const steel = flat({terrain: [{rect: [0, 120, 640, 40], m: 'earth'}, {rect: [100, 80, 40, 40], m: 'rock'}, {rect: [130, 80, 10, 40], m: 'steel'}]});
  const a = history(steel, [{who: 0, x: 95, skill: 'tunnel'}]).seen;
  assert.equal(a.find((s, i) => i > 0 && s.state === 'walk' && a[i - 1].state === 'tunnel').x, 124);
  const oneway = flat({terrain: [{rect: [0, 120, 640, 40], m: 'earth'}, {rect: [100, 80, 40, 40], m: 'rock'}, {rect: [100, 80, 40, 40], oneway: 'left'}]});
  const b = history(oneway, [{who: 0, x: 95, skill: 'tunnel'}]).seen;
  assert.equal(b.find((s, i) => i > 0 && s.state === 'walk' && b[i - 1].state === 'tunnel').x, 95);
});

test('a stopper turns walkers back, and a popper clears it away', () => {
  const def = flat({count: 3, exits: [{x: 10, y: 119}], entrances: [{x: 60, y: 90}]});
  const {res} = history(def, [{who: 0, x: 120, skill: 'stop'}, {tick: 600, who: 0, skill: 'pop'}]);
  assert.equal(res.saved, 2);
  assert.equal(res.game.endReason, 'all');
});

test('a digger stops at steel', () => {
  const def = flat({terrain: [{rect: [0, 120, 640, 40], m: 'earth'}, {rect: [0, 140, 640, 20], m: 'steel'}]});
  const {seen} = history(def, [{who: 0, x: 80, skill: 'dig'}]);
  const after = seen.find((s, i) => i > 0 && s.state === 'walk' && seen[i - 1].state === 'dig');
  assert.equal(after.y, 139);
});

test('the nuke pops everyone and ends the level', () => {
  const {res} = history(flat({count: 5}), [{tick: 200, nuke: true}]);
  assert.equal(res.game.endReason, 'nuke');
  assert.equal(res.game.lost, 5);
});

const rexAt = (x, extra = {}) => flat({dinos: [{type: 'rex', x, y: 119, x0: x, x1: x, dir: -1}], ...extra});

test('a dinosaur eats one trundler at a time, so close followers slip past', () => {
  const {res} = history(rexAt(200, {count: 2, rate: 99}), []);
  assert.equal(res.saved, 1);
  assert.equal(res.game.lost, 1);
});

test('a dinosaur that swallows a Popper is knocked out', () => {
  const {res} = history(rexAt(200, {count: 4}), [{who: 0, x: 150, skill: 'pop'}, {who: 1, x: 80, skill: 'build'}]);
  assert.equal(res.game.dinos[0].state, 'sleep');
  assert.equal(res.saved, 3);
});

test('a pop close to a dinosaur knocks it out, and one far away does not', () => {
  const near = history(rexAt(200), [{who: 0, x: 100, skill: 'pop'}]).res;
  assert.equal(near.game.dinos[0].state, 'sleep');
  const far = history(rexAt(200), [{who: 0, x: 70, skill: 'pop'}]).res;
  assert.equal(far.game.dinos[0].state, 'walk');
});

test('a dinosaur walks into a hole and sinks in the lava below', () => {
  const def = flat({
    count: 2,
    exits: [{x: 10, y: 109}],
    terrain: [{rect: [0, 110, 640, 8], m: 'basalt'}],
    hazards: [{type: 'lava', x: 0, y: 146, w: 640, h: 14}],
    dinos: [{type: 'rex', x: 200, y: 109, x0: 90, x1: 300, dir: -1}],
  });
  const {res} = history(def, [{who: 1, x: 40, skill: 'stop'}, {who: 0, x: 120, skill: 'dig'}, {tick: 160, who: 1, skill: 'pop'}]);
  assert.ok(['sink', 'gone'].includes(res.game.dinos[0].state));
});

test('a tunnel under a dinosaur is safe', () => {
  const {res} = history(rexAt(200, {exits: [{x: 420, y: 139}]}), [{who: 0, x: 120, skill: 'dig'}, {who: 0, minY: 139, skill: 'tunnel'}]);
  assert.equal(res.saved, 1);
});

const gated = extra => flat({count: 3, gates: [{lock: 'sun', x: 200, y: 60, w: 12, h: 60}], ...extra});

test('a gate stays shut, and nothing gets through it, without its key', () => {
  const {res} = history(gated({keys: [{lock: 'moon', x: 100, y: 119}], time: 1}), [{who: 0, x: 194, skill: 'tunnel'}]);
  assert.equal(res.saved, 0);
  assert.equal(res.game.gates[0].open, false);
  assert.ok(res.game.solid(200, 119));
});

test('whoever carries the matching key opens the gate for everyone', () => {
  const {res} = history(gated({keys: [{lock: 'sun', x: 100, y: 119}]}), []);
  assert.equal(res.game.gates[0].open, true);
  assert.equal(res.game.keys[0].used, true);
  assert.equal(res.saved, 3);
});

test('a key goes back where it was found if its carrier is lost', () => {
  const {res} = history(gated({keys: [{lock: 'sun', x: 100, y: 119}]}), [{who: 0, x: 60, skill: 'pop'}, {who: 1, x: 70, skill: 'stop'}, {tick: 260, who: 1, skill: 'pop'}, {who: 2, x: 40, skill: 'stop'}]);
  const [key] = res.game.keys;
  assert.equal(key.holder, null);
  assert.equal(key.used, false);
  assert.deepEqual([key.x, key.y], [100, 119]);
});

test('one footstep on a plate opens every gate with its emblem', () => {
  const def = flat({count: 3, plates: [{lock: 'leaf', x: 120, y: 119}], gates: [{lock: 'leaf', x: 200, y: 60, w: 12, h: 60}, {lock: 'leaf', x: 240, y: 60, w: 12, h: 60}, {lock: 'star', x: 2, y: 60, w: 12, h: 60}]});
  const {res} = history(def, []);
  assert.deepEqual(res.game.gates.map(g => g.open), [true, true, false]);
  assert.equal(res.saved, 3);
});

test('a tall level goes on below the first screen', () => {
  const def = flat({height: 320, terrain: [{rect: [0, 300, 640, 20], m: 'earth'}], entrances: [{x: 30, y: 250}], exits: [{x: 200, y: 299}]});
  const {res} = history(def, []);
  assert.equal(res.game.h, 320);
  assert.equal(res.saved, 1);
});

test('release rate maps to arrival gaps', () => {
  assert.equal(releaseInterval(99), 4);
  assert.equal(releaseInterval(1), 53);
});

test('the service worker caches every shipped file', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const walk = dir => readdirSync(dir).flatMap(f => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
  const root = new URL('..', import.meta.url).pathname;
  for (const file of walk(join(root, 'src'))) {
    const rel = file.slice(root.length);
    assert.ok(sw.includes(`'${rel}'`), `sw.js is missing ${rel}`);
  }
});
