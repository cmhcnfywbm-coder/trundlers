// Pixel dinosaurs, drawn from character maps at startup. Each frame faces
// right with its feet on (ax, ay); the left-facing sheet is mirrored around ax.

const OUTLINE = '#160c18';

// g body, G light, d dark, s stripe, y belly, w white, k eye, r mouth, p tongue, c claw
const COLORS = {
  rex: {g: '#4faa3c', G: '#8ddb58', d: '#2c6e2f', s: '#23582a', y: '#e8dc96', w: '#ffffff', k: '#160c18', r: '#a3203f', p: '#ff7a9a', c: '#f4ecd0'},
  raptor: {g: '#2f8fc4', G: '#7fd4f2', d: '#1d5688', s: '#ffb23e', y: '#dff0e2', w: '#ffffff', k: '#160c18', r: '#a3203f', p: '#ff7a9a', c: '#f4ecd0'},
  ptero: {g: '#a659cf', G: '#dc9cf5', d: '#6c3192', s: '#ff9f45', y: '#f3d9ff', w: '#ffffff', k: '#160c18', r: '#a3203f', p: '#ff7a9a', c: '#ffd34a'},
};

const REX_HEAD = {
  shut: [
    '..gggggg....',
    '.gGGGGGGgg..',
    '.ggwkggGGGG.',
    'sggkkggggGdg',
    'gggggggggggg',
    'sgggwgwgwgwg',
    'ggyyyyyyyyy.',
    '.yyyyyyyy...',
  ],
  open: [
    '...ggggggg..',
    '..gGGGGGGGgg',
    '.gggwkgggGdg',
    'sgggkkgggggg',
    'ggggrwrwrwrw',
    'sgggrrrr....',
    'gggyrpppp...',
    'ggyyrrwrwrw.',
    '.yyyyyyyyyy.',
  ],
  out: [
    '..gggggg....',
    '.gGGGGGGgg..',
    '.ggggggGGGG.',
    'sggkkkgggGdg',
    'gggggggggggg',
    'sggggggggggg',
    'ggyyyyypp...',
    '.yyyyyypp...',
  ],
};
const REX_BODY = [
  '..............gggg',
  '............sgggg.',
  '..........gsggggg.',
  'd.......gggggggyy.',
  'gd....gsgggggggyyc',
  '.ggdggggsgggggyyc.',
  '..gggggggggggyyy..',
  '...ddggggggggyy...',
  '.....dggggggyy....',
];
const RAPTOR_HEAD = {
  shut: ['.sggg....', 'sgGGGGg..', 'ggwkgGGGg', '.ggggwgwg', '..yyyyy..'],
  open: ['.sgggg...', 'sgGGGGGgg', 'ggwkggggg', '.ggrwrwrw', '.gyrpp...', '..yyywyw.'],
  out: ['.sggg....', 'sgGGGGg..', 'ggkkgGGGg', '.gggggggg', '..yyypp..'],
};
const RAPTOR_BODY = [
  '..............gg',
  '.............ggy',
  'dd......sgsgggy.',
  '.gggdggggggggyc.',
  '...dggggggggyy..',
  '......dgggyy....',
];

class Sheet {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.px = new Array(w * h).fill(null);
  }

  set(x, y, c) {
    if (c && x >= 0 && y >= 0 && x < this.w && y < this.h) {
      this.px[y * this.w + x] = c;
    }
  }

  stamp(rows, x, y, pal) {
    rows.forEach((row, dy) => [...row].forEach((ch, dx) => ch !== '.' && this.set(x + dx, y + dy, pal[ch])));
  }

  // Dinosaurs prowl over dark rock, so each gets a dark rim to stand out.
  outline() {
    const src = [...this.px];
    const at = (x, y) => x >= 0 && y >= 0 && x < this.w && y < this.h && src[y * this.w + x] != null;
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (!at(x, y) && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) {
          this.set(x, y, OUTLINE);
        }
      }
    }
  }
}

// Offsets of the two feet through a four-frame stride: [dx, lift].
const STRIDE = [[[4, 0], [-3, 0]], [[1, 0], [0, 2]], [[-3, 0], [4, 0]], [[0, 2], [1, 0]]];

function leg(f, hipX, hipY, footX, footY, pal, c, thick) {
  const kneeX = Math.round((hipX + footX) / 2) + 1;
  const n = footY - hipY;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = Math.round(t < 0.5 ? hipX + (kneeX - hipX) * t * 2 : kneeX + (footX - kneeX) * (t - 0.5) * 2);
    const w = t < 0.45 ? thick + 1 : thick;
    for (let k = 0; k < w; k++) {
      f.set(x + k, hipY + i, pal[c]);
    }
  }
  for (let k = 0; k < thick + 2; k++) {
    f.set(footX + k, footY, pal[k === thick + 1 ? 'c' : c]);
  }
}

function rex(kind, step, bob = 0) {
  const f = new Sheet(42, 30);
  const pal = COLORS.rex;
  const [back, front] = STRIDE[step];
  leg(f, 17, 19, 16 + back[0], 28 - back[1], pal, 'd', 2);
  f.stamp(REX_BODY, 4, 11 + bob, pal);
  leg(f, 15, 19, 15 + front[0], 28 - front[1], pal, 'g', 3);
  f.stamp(REX_HEAD[kind], 18, 5 + bob, pal);
  return f;
}

function raptor(kind, step, bob = 0) {
  const f = new Sheet(42, 30);
  const pal = COLORS.raptor;
  const [back, front] = STRIDE[step];
  leg(f, 17, 23, 16 + back[0], 28 - back[1], pal, 'd', 1);
  f.stamp(RAPTOR_BODY, 6, 18 + bob, pal);
  leg(f, 15, 23, 15 + front[0], 28 - front[1], pal, 'g', 2);
  f.stamp(RAPTOR_HEAD[kind], 19, 14 + bob, pal);
  return f;
}

function ptero(kind, flap) {
  const f = new Sheet(42, 30);
  const pal = COLORS.ptero;
  const cy = 20;
  // Wings: a far one behind the body and a near one in front.
  const tip = [-9, -4, 4, -2][flap];
  const wing = (rootX, c, edge, dx) => {
    for (let i = 0; i <= 11; i++) {
      const y = Math.round(cy + (tip * i) / 11);
      const depth = Math.max(1, Math.round(5 - i * 0.4));
      for (let k = 0; k < depth; k++) {
        f.set(rootX - i + dx, y + k, k === 0 ? pal[edge] : pal[c]);
        f.set(rootX - i + dx + 1, y + k, k === 0 ? pal[edge] : pal[c]);
      }
    }
  };
  wing(20, 'd', 'd', 4);
  f.stamp(['...gggggg', 'dggggggggg', '.dyyyyyyy.'], 11, cy - 1, pal);
  wing(18, 'g', 'G', 2);
  f.stamp(
    kind === 'open'
      ? ['ss.......', '.sggg....', '..gwkGGggcc', '.gggg....', '..ggrccc.', '....ccc..']
      : ['ss.......', '.sggg....', kind === 'out' ? '..gkkGGggccc' : '..gwkGGggccc', '.ggggcccc'],
    19, cy - 4, pal);
  return f;
}

// Knocked out: slumped on the ground with its chin down and eyes shut.
const ASLEEP = {
  rex() {
    const f = new Sheet(42, 30);
    const pal = COLORS.rex;
    f.stamp(['ggggg', 'gggggc'], 17, 27, pal);
    f.stamp(REX_BODY, 2, 19, pal);
    f.stamp(['ggggc', '.gggggc'], 9, 27, pal);
    f.stamp(REX_HEAD.out, 19, 21, pal);
    return f;
  },
  raptor() {
    const f = new Sheet(42, 30);
    const pal = COLORS.raptor;
    f.stamp(RAPTOR_BODY, 5, 22, pal);
    f.stamp(['gggc', '.gggc'], 13, 27, pal);
    f.stamp(RAPTOR_HEAD.out, 20, 24, pal);
    return f;
  },
  ptero() {
    const f = new Sheet(42, 30);
    const pal = COLORS.ptero;
    f.stamp(['...gggggg', 'dggggggggg', '.dyyyyyyy.'], 11, 26, pal);
    f.stamp(['GGGGGG....', '.gGGGGGGG.', '..ggggggggg', '....dgggg'], 7, 25, pal);
    f.stamp(['ss.......', '.sggg....', '..gkkGGgccc', '.ggggcccc'], 19, 25, pal);
    return f;
  },
};

function toCanvas(list, mirror, ax) {
  const {w, h} = list[0];
  const c = new OffscreenCanvas(list.length * w, h);
  const ctx = c.getContext('2d');
  list.forEach((f, n) => {
    f.px.forEach((col, i) => {
      if (col) {
        const x = i % w;
        const tx = mirror ? 2 * ax - x : x;
        if (tx >= 0 && tx < w) {
          ctx.fillStyle = col;
          ctx.fillRect(n * w + tx, Math.floor(i / w), 1, 1);
        }
      }
    });
  });
  return c;
}

const AX = 20;
const AY = 28;

export function buildDinoSprites() {
  const out = {};
  for (const [name, make] of Object.entries({rex, raptor, ptero})) {
    // 0-3 moving, 4 bite, 5-6 chewing, 7 knocked out.
    const list = [0, 1, 2, 3].map(i => make('shut', i, i % 2));
    list.push(make('open', 0), make('shut', 0), make('open', 0, 1), ASLEEP[name]());
    list.forEach(f => f.outline());
    out[name] = {right: toCanvas(list, false, AX), left: toCanvas(list, true, AX), w: 42, h: 30, ax: AX, ay: AY};
  }
  return out;
}

function dinoFrame(d, frame) {
  switch (d.state) {
    case 'chew':
      return d.frame < 6 ? 4 : 5 + (Math.floor(d.frame / 5) % 2);
    case 'sleep':
      return 7;
    case 'fall':
    case 'sink':
      return 4;
    default:
      return d.wait > 0 && d.type !== 'ptero' ? 0 : Math.floor(frame / (d.type === 'rex' ? 9 : 5)) % 4;
  }
}

export function drawDino(ctx, sprites, d, x0, frame) {
  if (d.state === 'gone') {
    return;
  }
  const s = sprites.dinos[d.type];
  const n = dinoFrame(d, frame);
  const sink = d.state === 'sink' ? d.frame : 0;
  const dy = d.type === 'ptero' && d.state !== 'sleep' ? 5 : 0;
  const x = d.x - s.ax - x0;
  const y = d.y - s.ay + sink + dy;
  ctx.drawImage(d.dir < 0 ? s.left : s.right, n * s.w, 0, s.w, s.h, x, y, s.w, s.h);
  if (d.state === 'sleep') {
    ctx.fillStyle = '#cfd8ff';
    for (let i = 0; i < 2; i++) {
      const t = (frame + i * 40) % 80;
      const zx = d.x - x0 + 6 + Math.floor(t / 10);
      const zy = d.y - 16 - Math.floor(t / 6);
      for (const [px, py] of [[0, 0], [1, 0], [2, 0], [1, 1], [0, 2], [1, 2], [2, 2]]) {
        ctx.fillRect(zx + px, zy + py, 1, 1);
      }
    }
  } else if (d.bomb > 0 && frame % 8 < 4) {
    // A swallowed Popper is ticking.
    ctx.fillStyle = '#ffd34a';
    ctx.fillRect(d.x - x0 - 3, d.y - 12 + dy, 3, 3);
  }
}
