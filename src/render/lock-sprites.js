// Keys, plates and the stone furniture of the Relic halls.

import {LOCKS, EMBLEMS} from '../engine/locks.js';

function canvas(w, h, draw) {
  const c = new OffscreenCanvas(w, h);
  const ctx = c.getContext('2d');
  draw((x, y, col, cw = 1, ch = 1) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, cw, ch);
  }, ctx);
  return c;
}

// A key hanging point down, its handle a medallion bearing the emblem.
function keyCanvas(lock) {
  const c = LOCKS[lock];
  return canvas(11, 19, put => {
    const edge = '#1a1020';
    put(2, 0, edge, 7, 11);
    put(0, 2, edge, 11, 7);
    put(1, 1, edge, 9, 9);
    put(4, 10, edge, 3, 9);
    put(6, 13, edge, 4, 5);
    put(2, 1, c.main, 7, 9);
    put(1, 2, c.main, 9, 7);
    put(2, 1, c.light, 6, 1);
    put(1, 2, c.light, 1, 6);
    put(2, 2, c.dark, 7, 7);
    EMBLEMS[lock].forEach((row, y) => [...row].forEach((ch, x) => ch === '#' && put(2 + x, 2 + y, c.light)));
    put(5, 10, c.main, 1, 8);
    put(6, 14, c.main, 3, 1);
    put(6, 16, c.main, 2, 1);
  });
}

// A key small enough to carry overhead.
function carriedCanvas(lock) {
  const c = LOCKS[lock];
  return canvas(11, 7, put => {
    put(0, 0, '#1a1020', 7, 7);
    put(6, 2, '#1a1020', 5, 5);
    put(1, 1, c.main, 5, 5);
    put(2, 2, c.dark, 3, 3);
    put(3, 3, c.light);
    put(1, 1, c.light, 4, 1);
    put(6, 3, c.main, 4, 1);
    put(7, 4, c.main, 1, 2);
    put(9, 4, c.main, 1, 1);
  });
}

function plateCanvas(lock, down) {
  const c = LOCKS[lock];
  return canvas(15, 6, put => {
    put(0, 4, '#2a2836', 15, 2);
    put(1, 4, '#5b586e', 13, 1);
    if (down) {
      put(3, 4, c.dark, 9, 1);
    } else {
      put(3, 1, '#1a1020', 9, 3);
      put(3, 1, c.light, 9, 1);
      put(3, 2, c.main, 9, 2);
      put(6, 2, c.dark, 3, 1);
    }
  });
}

// A stone trundler on a plinth, from the days when they built all this.
function statueCanvas(mossy) {
  return canvas(24, 34, put => {
    const [lit, mid, dark] = ['#c3c6bd', '#8f9590', '#565d62'];
    put(3, 28, dark, 18, 6);
    put(4, 28, mid, 16, 5);
    put(4, 28, lit, 16, 1);
    put(5, 24, dark, 14, 4);
    put(6, 24, mid, 12, 4);
    put(6, 24, lit, 12, 1);
    const body = ['..mmmmmm..', '.llmmmmmd.', 'llmmmmmmdd', 'lmkmmmkmdd', 'lmkmmmkmdd', 'lmmmmmmmdd', '.mmmmmmdd.', '..mmmddd..', '..dd..dd..'];
    const pal = {m: mid, l: lit, d: dark, k: '#262b33'};
    body.forEach((row, y) => [...row].forEach((ch, x) => pal[ch] && put(7 + x, 15 + y, pal[ch])));
    // The sprout, and a lantern held aloft.
    put(11, 12, mid, 1, 3);
    put(9, 11, lit, 2, 2);
    put(12, 10, mid, 2, 2);
    put(17, 13, mid, 1, 6);
    put(15, 7, dark, 5, 6);
    put(16, 8, '#ffcf6a', 3, 4);
    put(17, 9, '#fff0a0', 1, 2);
    put(16, 6, mid, 3, 1);
    if (mossy) {
      for (const [x, y, w] of [[4, 28, 5], [5, 29, 2], [13, 24, 4], [8, 15, 3], [15, 28, 3]]) {
        put(x, y, '#5f8a3c', w, 1);
      }
      put(6, 30, '#3f6a2c', 1, 3);
      put(16, 29, '#3f6a2c', 1, 2);
    }
  });
}

// A hanging banner with an emblem. Its (x, y) is the foot of its shadow.
function bannerCanvas(lock) {
  const c = LOCKS[lock];
  return canvas(15, 30, put => {
    put(0, 0, '#6b4220', 15, 2);
    put(0, 0, '#a0662e', 15, 1);
    put(2, 2, c.dark, 11, 21);
    put(3, 2, c.main, 9, 1);
    for (let x = 0; x < 11; x++) {
      put(2 + x, 23, c.dark, 1, 1 + Math.abs(5 - x));
    }
    put(3, 21, c.main, 9, 1);
    EMBLEMS[lock].forEach((row, y) => [...row].forEach((ch, x) => ch === '#' && put(4 + x, 7 + y, c.light)));
  });
}

export function buildLockSprites() {
  const each = fn => Object.fromEntries(Object.keys(LOCKS).map(k => [k, fn(k)]));
  const emblem = lock => canvas(9, 9, put => {
    for (const [ox, oy, col] of [[0, 1, '#1a1020'], [2, 1, '#1a1020'], [1, 0, '#1a1020'], [1, 2, '#1a1020'], [1, 1, LOCKS[lock].main]]) {
      EMBLEMS[lock].forEach((row, y) => [...row].forEach((ch, x) => ch === '#' && put(ox + x, oy + y, col)));
    }
  });
  return {emblem: each(emblem), key: each(keyCanvas), carried: each(carriedCanvas), plate: each(k => plateCanvas(k, false)), plateDown: each(k => plateCanvas(k, true))};
}

export function buildReliefs() {
  const single = list => {
    const [{width: w, height: h}] = list;
    const c = new OffscreenCanvas(w * list.length, h);
    list.forEach((f, i) => c.getContext('2d').drawImage(f, i * w, 0));
    return {canvas: c, w, h, n: list.length};
  };
  return {statue: single([statueCanvas(false), statueCanvas(true)]), banner: single(Object.keys(LOCKS).map(bannerCanvas))};
}

export function drawPlates(ctx, sprites, game, x0, frame = 0) {
  for (const p of game.plates) {
    if (!p.down) {
      // Its emblem hangs in the air above, until somebody steps on it.
      ctx.globalAlpha = 0.75 + 0.25 * Math.sin(frame / 12);
      ctx.drawImage(sprites.locks.emblem[p.lock], p.x - 4 - x0, p.y - 22 + Math.round(Math.sin(frame / 16)));
      ctx.globalAlpha = 1;
    }
    ctx.drawImage(sprites.locks[p.down ? 'plateDown' : 'plate'][p.lock], p.x - 7 - x0, p.y - 4);
  }
}

export function drawKeys(ctx, sprites, game, x0, frame) {
  for (const k of game.keys) {
    if (k.used) {
      continue;
    }
    if (k.holder != null) {
      ctx.drawImage(sprites.locks.carried[k.lock], k.x - 5 - x0, k.y - 20 + (Math.floor(frame / 6) % 2));
      continue;
    }
    const bob = Math.round(Math.sin(frame / 14) * 1.5);
    const x = k.x - x0;
    ctx.globalAlpha = 0.16 + 0.06 * Math.sin(frame / 10);
    ctx.fillStyle = LOCKS[k.lock].light;
    ctx.beginPath();
    ctx.arc(x, k.y - 14 + bob, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.drawImage(sprites.locks.key[k.lock], x - 5, k.y - 23 + bob);
  }
}
