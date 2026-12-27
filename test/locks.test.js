import test from 'node:test';
import assert from 'node:assert/strict';
import {LEVELS} from '../src/levels/index.js';
import {Game} from '../src/engine/game.js';
import {runSolution} from '../tools/solve.mjs';

// Opens every gate in a level by standing somebody where it matters.
function openAll(def) {
  const game = new Game(def);
  const stand = (x, y) => {
    const c = {id: game.creatures.length, alive: true, state: 'stop', x, y, dir: 1, fuse: 0};
    game.creatures.push(c);
    return c;
  };
  game.plates.forEach(p => stand(p.x, p.y));
  const carriers = game.keys.map(k => stand(k.x, k.y));
  game.step();
  for (const [i, k] of game.keys.entries()) {
    for (const g of game.gates.filter(g => g.lock === k.lock)) {
      carriers[i].x = g.x - 2;
      carriers[i].y = g.y + g.h - 1;
      game.step();
    }
  }
  return game;
}

for (const def of LEVELS.filter(l => l.gates)) {
  const keys = new Set((def.keys ?? []).map(k => k.lock));
  const plates = new Set((def.plates ?? []).map(p => p.lock));

  test(`${def.id} ${def.name}: every gate has just one kind of opener`, () => {
    for (const g of def.gates) {
      assert.ok(keys.has(g.lock) !== plates.has(g.lock), `${g.lock} gate has ${keys.has(g.lock) ? 'both a key and a plate' : 'neither a key nor a plate'}`);
    }
  });

  test(`${def.id} ${def.name}: no known way to win does without the keys`, () => {
    for (const steps of [def.solution, ...(def.alternatives ?? [])]) {
      assert.equal(runSolution({...def, keys: []}, steps).ok, false);
    }
  });

  test(`${def.id} ${def.name}: every open gate leaves a clear way through`, () => {
    const game = openAll(def);
    for (const g of game.gates) {
      assert.ok(g.open, `${g.lock} gate opens`);
      const flat = g.w > g.h;
      const [before, after] = flat ? [[g.x + (g.w >> 1), g.y - 1], [g.x + (g.w >> 1), g.y + g.h]] : [[g.x - 1, g.y + g.h - 9], [g.x + g.w, g.y + g.h - 9]];
      assert.ok(!game.solid(...before) && !game.solid(...after), `${g.lock} gate at ${g.x},${g.y} leads somewhere`);
    }
  });
}
