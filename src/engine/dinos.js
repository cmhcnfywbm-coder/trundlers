// Dinosaurs: hungry patrollers that eat trundlers.
//
// A level lists them as {type, x, y, x0, x1, dir}: feet at (x, y), pacing
// between x0 and x1. They are not clever, which is what makes them beatable:
//
//   - A dinosaur eats one trundler at a time, and stands still to chew.
//   - It walks straight into any hole, and lava is the end of it.
//   - A pop close by knocks it out for good, and so does swallowing a Popper.
//   - It only sees what is level with it, so tunnels and high bridges are safe.

const FALL_SPEED = 3;
const STEP = 3;
const TURN_WAIT = 8;
const SINK_TICKS = 24;

// pace: moves on this many ticks out of every three. reach: how far in front
// it can bite. tall: how high it can bite.
export const DINO_TYPES = {
  rex: {pace: 1, reach: 13, tall: 22, chew: 44},
  raptor: {pace: 2, reach: 10, tall: 13, chew: 26},
  ptero: {pace: 2, reach: 9, tall: 9, chew: 36, flies: true},
};

const SAFE = new Set(['splat', 'drown', 'burn', 'exit']);

export function makeDino(d) {
  return {
    type: d.type,
    x: d.x,
    y: d.y,
    baseY: d.y,
    x0: d.x0,
    x1: d.x1,
    dir: d.dir ?? 1,
    state: 'walk',
    frame: 0,
    wait: 0,
    // Ticks until a swallowed Popper goes off, or 0.
    bomb: 0,
  };
}

function setState(d, state) {
  d.state = state;
  d.frame = 0;
}

export function dinoAwake(d) {
  return d.state === 'walk' || d.state === 'chew' || d.state === 'fall';
}

export function stepDino(game, d) {
  if (d.state === 'gone') {
    return;
  }
  d.frame++;
  if (d.state === 'sink') {
    if (d.frame >= SINK_TICKS) {
      setState(d, 'gone');
    }
    return;
  }
  if (d.bomb > 0 && --d.bomb === 0) {
    game.emit('pop', d.x, d.y);
    knockOut(game, d);
    return;
  }
  const type = DINO_TYPES[d.type];
  if (!type.flies || d.state === 'sleep') {
    if (fallOrSink(game, d)) {
      return;
    }
  }
  if (d.state === 'sleep') {
    return;
  }
  if (d.state === 'chew') {
    if (d.frame >= type.chew) {
      setState(d, 'walk');
    }
    return;
  }
  const prey = findPrey(game, d, type);
  if (prey) {
    d.bomb = prey.fuse > 0 ? prey.fuse : prey.state === 'ohno' ? 1 : d.bomb;
    game.remove(prey, 'lost');
    game.emit('chomp', d.x, d.y);
    setState(d, 'chew');
    return;
  }
  walk(game, d, type);
}

// Drops a dinosaur whose footing has gone. Returns whether it is off its feet.
function fallOrSink(game, d) {
  for (const z of game.hazards) {
    if (d.x >= z.x && d.x < z.x + z.w && d.y >= z.y + 3 && d.y < z.y + z.h + 8) {
      game.emit('sizzle', d.x, d.y);
      setState(d, 'sink');
      return true;
    }
  }
  if (game.solid(d.x, d.y + 1)) {
    if (d.state === 'fall') {
      setState(d, 'walk');
    }
    return false;
  }
  if (d.state !== 'sleep' && d.state !== 'fall') {
    setState(d, 'fall');
  }
  for (let i = 0; i < FALL_SPEED && !game.solid(d.x, d.y + 1); i++) {
    d.y++;
  }
  if (d.y > game.h + 30) {
    setState(d, 'gone');
  }
  return true;
}

function walk(game, d, type) {
  if (d.wait > 0) {
    d.wait--;
    return;
  }
  if (d.frame % 3 >= type.pace) {
    return;
  }
  const nx = d.x + d.dir;
  if (nx < d.x0 || nx > d.x1) {
    turn(d);
    return;
  }
  if (type.flies) {
    d.x = nx;
    d.y = d.baseY + Math.round(Math.sin(d.frame / 14) * 5);
    return;
  }
  let up = 0;
  while (up <= STEP && game.solid(nx, d.y - up)) {
    up++;
  }
  if (up > STEP || game.terrain.anySolid(nx, d.y - type.tall + 5, nx, d.y - STEP - 1)) {
    turn(d);
    return;
  }
  d.x = nx;
  d.y -= up;
  for (let i = 0; up === 0 && i < STEP && !game.solid(d.x, d.y + 1); i++) {
    if (!game.terrain.anySolid(d.x, d.y + 1, d.x, d.y + 1 + STEP - i)) {
      break;
    }
    d.y++;
  }
}

function turn(d) {
  d.dir = -d.dir;
  d.wait = TURN_WAIT;
}

function findPrey(game, d, type) {
  for (const c of game.creatures) {
    if (!c.alive || SAFE.has(c.state)) {
      continue;
    }
    const ahead = (c.x - d.x) * d.dir;
    const below = type.flies ? type.tall : 3;
    if (ahead < -3 || ahead > type.reach || c.y < d.y - type.tall || c.y > d.y + below) {
      continue;
    }
    // Not through walls.
    if (game.terrain.anySolid(d.x, c.y - 4, c.x, c.y - 4)) {
      continue;
    }
    return c;
  }
  return null;
}

export function knockOut(game, d) {
  d.bomb = 0;
  setState(d, 'sleep');
  game.emit('dinodown', d.x, d.y);
}

// A pop at (x, y) knocks out any dinosaur close to it.
export function popNearDinos(game, x, y) {
  for (const d of game.dinos) {
    if (dinoAwake(d) && Math.abs(d.x - x) <= 18 && y >= d.y - DINO_TYPES[d.type].tall - 10 && y <= d.y + 12) {
      knockOut(game, d);
    }
  }
}
