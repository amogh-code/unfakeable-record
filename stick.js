// A split hazel stick. One half is cut from the record as it is, the other from the record as it was.
// Every notch is placed by the real SHA-256 codes, so the halves fit only when the histories are the same.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function noise(seed) { let s = seed | 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const wave = seed => { const r = noise(seed), a = [1, 2, 3, 5, 8].map(f => [f * (.7 + r() * .6), r() * 6.28, 1 / (f + 1)]); return t => a.reduce((s, [f, p, k]) => s + Math.sin(t * f + p) * k, 0); };

function sheet(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }

// The bare stick, seen from above and split nowhere yet: pale wood, long grain, bark on both edges.
const woods = new Map();
function wood(w, h, seed) {
  const id = [w, h, seed].join(); if (woods.has(id)) return woods.get(id); if (woods.size > 40) woods.clear();
  const c = sheet(w, h), g = c.getContext('2d'), r = noise(seed), W = c.width, H = c.height, edge = wave(seed + 1), edge2 = wave(seed + 2);
  const left = y => 1.5 + (edge(y / H * 5) + 1.6) * W * .008, right = y => W - 1.5 - (edge2(y / H * 5) + 1.6) * W * .008;
  g.beginPath(); g.moveTo(left(0) + 3, 1); g.lineTo(right(0) - 3, 0); for (let y = 0; y <= H; y += 4) g.lineTo(right(y), Math.min(H, y + 2)); g.lineTo(right(H) - 2, H); g.lineTo(left(H) + 4, H - 1.5); for (let y = H; y >= 0; y -= 4) g.lineTo(left(y), y); g.closePath(); g.clip();
  const face = g.createLinearGradient(0, 0, W, 0); [[0, '#B98A4E'], [.12, '#E3BF80'], [.3, '#F3DBA6'], [.52, '#EED094'], [.72, '#F1D8A1'], [.9, '#DDB675'], [1, '#A87A41']].forEach(s => face.addColorStop(...s)); g.fillStyle = face; g.fillRect(0, 0, W, H);
  for (let i = 0; i < W * 1.1; i++) { // grain
    const x = r() * W, y = r() * H - H * .2, len = H * (.12 + r() * .7), bend = (r() - .5) * W * .03, dark = r();
    g.strokeStyle = dark < .7 ? `rgba(140,88,36,${.05 + r() * .16})` : `rgba(255,247,220,${.1 + r() * .25})`; g.lineWidth = .4 + r() * W * .008; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + bend, y + len / 2, x + bend * .4, y + len); g.stroke();
  }
  for (let i = 0; i < H / 260; i++) { // a knot now and then
    const x = W * (.2 + r() * .6), y = r() * H, s = W * (.03 + r() * .035); for (let k = 5; k > 0; k--) { g.strokeStyle = `rgba(110,62,24,${.1 + (5 - k) * .05})`; g.lineWidth = s * .28; g.beginPath(); g.ellipse(x, y, s * k * .32, s * k * .75, 0, 0, 7); g.stroke(); } g.fillStyle = 'rgba(96,52,20,.6)'; g.beginPath(); g.ellipse(x, y, s * .3, s * .6, 0, 0, 7); g.fill();
  }
  for (const side of [0, 1]) { // bark
    const at = side ? right : left, dir = side ? -1 : 1, thick = wave(seed + 7 + side), deep = y => W * (.05 + .014 * thick(y / H * 16));
    g.fillStyle = '#5A3823'; g.beginPath(); g.moveTo(at(0) - dir * 4, 0); for (let y = 0; y <= H; y += 3) g.lineTo(at(y) + dir * deep(y), y); g.lineTo(at(H) - dir * 4, H); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,240,200,.35)'; g.lineWidth = Math.max(.6, W * .006); g.beginPath(); for (let y = 0; y <= H; y += 3) g.lineTo(at(y) + dir * (deep(y) + W * .008), y); g.stroke();
    for (let y = 0; y < H; y += 3 + r() * 9) { g.fillStyle = r() < .5 ? 'rgba(34,18,10,.5)' : 'rgba(172,124,88,.55)'; g.fillRect(at(y) + dir * W * (.004 + r() * .03) - 1, y, W * .008 + r() * W * .012, 1 + r() * 7); }
  }
  woods.set(id, c); return c;
}

// The notches of one line: how many, how wide and how slanted, all read from its code.
export function notches(code) { const n = 3 + code[0] % 3, out = []; let y = 0; const gaps = []; for (let i = 0; i <= n; i++) { gaps.push(.5 + code[1 + i] / 255); y += gaps[i]; } let at = 0; for (let i = 0; i < n; i++) { at += gaps[i] / y; out.push({ y: .1 + at * .8, wide: .045 + (code[10 + i] / 255) ** 1.6 * .1, slant: (code[20 + i] / 255 - .5) * .16 }); } return out; }

function carve(base, codes, row, top) {
  const c = sheet(base.width, base.height), g = c.getContext('2d'), W = c.width; g.drawImage(base, 0, 0);
  codes.forEach((code, i) => code && notches(code).forEach(n => {
    const y = top + (i + n.y) * row, h = Math.max(2.5, n.wide * row), s = n.slant * row; // the cut runs right across both halves
    const shape = () => { g.beginPath(); g.moveTo(-1, y - h / 2 - s / 2); g.lineTo(W + 1, y - h / 2 + s / 2); g.lineTo(W + 1, y + h / 2 + s / 2); g.lineTo(-1, y + h / 2 - s / 2); g.closePath(); };
    g.save(); g.globalCompositeOperation = 'source-atop'; shape(); const f = g.createLinearGradient(0, y - h / 2, s * .02, y + h / 2); [[0, '#3E2210'], [.42, '#7E4D22'], [.5, '#4A2911'], [.56, '#C08C4C'], [.92, '#F6E0AE'], [1, '#FFF3CF']].forEach(k => f.addColorStop(...k)); g.fillStyle = f; g.fill(); g.restore();
    g.globalCompositeOperation = 'destination-out'; const bite = Math.min(W * .055, h * .8); for (const side of [0, 1]) { const x = side ? W : 0, d = side ? -1 : 1, yy = y + (side ? s : -s) / 2; g.beginPath(); g.moveTo(x - d, yy - h * .62); g.lineTo(x + d * bite, yy); g.lineTo(x - d, yy + h * .62); g.fill(); } g.globalCompositeOperation = 'source-over';
  }));
  return c;
}
// Keep one side of a wandering split.
function halve(c, side, seed) {
  const out = sheet(c.width, c.height), g = out.getContext('2d'), W = c.width, H = c.height, line = splitLine(W, H, seed); g.drawImage(c, 0, 0);
  g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(side ? -2 : W + 2, -2); for (let y = -2; y <= H + 2; y += 2) g.lineTo(line(y), y); g.lineTo(side ? -2 : W + 2, H + 2); g.fill();
  g.globalCompositeOperation = 'source-atop'; g.strokeStyle = side ? 'rgba(255,246,214,.9)' : 'rgba(96,56,22,.55)'; g.lineWidth = Math.max(1, W * .012); g.beginPath(); for (let y = -2; y <= H + 2; y += 2) g.lineTo(line(y), y); g.stroke(); return out;
}
function splitLine(W, H, seed) { const a = wave(seed + 40), b = wave(seed + 41), u = H / Math.max(W, 1) * 1.2; return y => W / 2 + a(y / H * u) * W * .022 + b(y / H * u * 7) * W * .008; }

export class Stick {
  // rows: how many lines fit on it. lying: draw it on its side. gap: extra room around the wood, as a share of its width.
  constructor(canvas, { rows, seed = 7, lying = false, width = .56, ends = .3, onBreak } = {}) {
    Object.assign(this, { canvas, rows, seed, lying, share: width, ends, onBreak, mine: [], theirs: [], open: 0, goal: 0, speed: 0, pull: 0, chips: [], cut: 1, away: 0, awayGoal: 0, awaySpeed: 0 });
    this.g = canvas.getContext('2d'); new ResizeObserver(() => this.fit()).observe(canvas); this.fit();
  }
  fit() {
    const b = this.canvas.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); if (!b.width) return;
    const w = Math.round(b.width * dpr), h = Math.round(b.height * dpr); if (this.canvas.width === w && this.canvas.height === h && this.base) return;
    this.canvas.width = w; this.canvas.height = h; this.dpr = dpr; [this.W, this.H] = this.lying ? [h, w] : [w, h];
    this.w = Math.round(this.W * this.share); this.row = this.H / (this.rows + this.ends); this.top = this.row * this.ends / 2; this.base = wood(this.w, this.H, this.seed); this.cutAll(); this.draw();
  }
  // codes: one Uint8Array for each line. theirs may be shorter, or null when nobody else holds a half.
  set(mine, theirs, { still = false } = {}) {
    const was = this.mine; this.mine = mine; this.theirs = theirs; const a = theirs ?? [];
    let broken = -1; if (theirs) for (let i = 0; i < a.length; i++) if (!mine[i] || !mine[i].every((x, k) => x === a[i][k])) { broken = i; break; }
    let from = 0; while (from < mine.length && was[from] && was[from].every((x, k) => x === mine[from][k])) from++;
    const fresh = broken !== this.broken && broken >= 0; this.broken = broken; if (broken >= 0) this.breakAt = this.top + (broken + .08) * this.row;
    this.goal = broken >= 0 ? 1 : 0; this.awayGoal = theirs ? 0 : 1;
    if (!this.base) return; const old = this.left; this.cutAll();
    if (still || calm.matches) { this.open = this.goal; this.away = this.awayGoal; this.old = null; this.cut = 1; this.chips = []; return this.draw(); }
    if (was.length && from < Math.max(mine.length, was.length)) { this.old = old; this.cut = 0; this.cutFrom = this.top + from * this.row; for (let i = 0; i < 7; i++) this.chips.push({ x: this.W / 2 - Math.random() * this.w * .4, y: this.cutFrom + Math.random() * this.row, vx: -(1 + Math.random() * 3) * this.dpr, vy: -(1 + Math.random() * 4) * this.dpr, a: Math.random() * 6, s: (3 + Math.random() * 6) * this.dpr, life: 1 }); }
    if (fresh && this.onBreak) this.onBreak(broken); this.wake();
  }
  cutAll() { const n = this.mine.length, end = Math.min(this.H, this.top * 2 + n * this.row); this.left = halve(this.short(carve(this.base, this.mine, this.row, this.top), end), 0, this.seed); if (this.right && this.rightOf === this.theirs && this.rightOn === this.base) return; this.rightOf = this.theirs; this.rightOn = this.base; const m = (this.theirs ?? []).length; this.right = halve(this.short(carve(this.base, this.theirs ?? [], this.row, this.top), Math.min(this.H, this.top * 2 + m * this.row)), 1, this.seed); }
  short(c, end) { if (end < this.H - 2) { const g = c.getContext('2d'); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(-2, end); g.lineTo(c.width + 2, end - this.w * .06); g.lineTo(c.width + 2, this.H + 2); g.lineTo(-2, this.H + 2); g.fill(); g.globalCompositeOperation = 'source-over'; } return c; }
  wake() { if (!this.id) { this.last = 0; this.id = requestAnimationFrame(t => this.step(t)); } }
  step(now) {
    const dt = Math.min(.032, this.last ? (now - this.last) / 1000 : .016); this.last = now;
    for (let i = 0; i < 4; i++) { const h = dt / 4; this.speed += ((this.goal - this.open) * 170 - this.speed * 11) * h; this.open += this.speed * h; this.awaySpeed += ((this.awayGoal - this.away) * 90 - this.awaySpeed * 15) * h; this.away += this.awaySpeed * h; if (!this.held) { this.pullSpeed = (this.pullSpeed ?? 0) + (-this.pull * 190 - (this.pullSpeed ?? 0) * 12) * h; this.pull += this.pullSpeed * h; } }
    if (this.cut < 1) this.cut = Math.min(1, this.cut + dt * 3.2);
    for (const c of this.chips) { c.x += c.vx * dt * 60; c.y += c.vy * dt * 60; c.vy += .28 * this.dpr * dt * 60; c.a += .12; c.life -= dt * 1.5; } this.chips = this.chips.filter(c => c.life > 0);
    this.draw();
    const still = Math.abs(this.open - this.goal) + Math.abs(this.speed) / 30 + Math.abs(this.away - this.awayGoal) + Math.abs(this.awaySpeed) / 30 < .002 && this.cut === 1 && !this.chips.length && !this.held && Math.abs(this.pull) + Math.abs(this.pullSpeed ?? 0) / 30 < .002;
    if (still) { this.open = this.goal; this.away = this.awayGoal; this.pull = 0; this.id = 0; this.draw(); } else this.id = requestAnimationFrame(t => this.step(t));
  }
  // How far each half has bent away at this height. A split runs from the break to the far end.
  bend(y) { const at = this.breakAt ?? 0, t = clamp((y - at) / Math.max(1, this.H - at), 0, 1), long = clamp((this.H - at) / this.H, .3, 1), room = (this.W - this.w) / 2; return this.open * (y > at ? this.w * .022 + room * .86 * long * (t * .35 + t * t * .65) : 0); }
  draw() {
    const { g, W, H, w } = this; if (!this.base) return; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.canvas.width, this.canvas.height); if (this.lying) g.setTransform(0, 1, 1, 0, 0, 0);
    const x0 = (W - w) / 2, room = x0, split = this.broken >= 0 || Math.abs(this.open) > .001, wide = this.pull * room * .8, far = this.away * W, step = Math.max(2, Math.round(1.6 * this.dpr)), cutY = this.cutFrom + (H - this.cutFrom) * this.cut;
    const shift = (y, side) => (side ? 1 : -1) * (this.bend(y) * (side ? 1 : .55) + wide) + (side ? far : 0), solid = split ? Math.floor(clamp(this.breakAt ?? 0, 0, H)) : H;
    const slice = (tex, x, side) => {
      if (tex === 'shade') { // one soft shape, bent like the wood
        const l = x + w * (side ? .5 : 0), r = l + w * .5 - 2; g.fillStyle = 'rgba(44,22,66,.2)';
        for (const o of [.05, .085]) { g.beginPath(); g.moveTo(l + shift(0, side) + w * o * .5, w * o); const ys = [0, solid]; for (let y = solid + 1; y < H; y += H / 24) ys.push(y); ys.push(H); for (const y of ys) g.lineTo(r + shift(y, side) + w * o * .5, y + w * o); for (const y of ys.reverse()) g.lineTo(l + shift(y, side) + w * o * .5, y + w * o); g.fill(); }
        return;
      }
      if (solid > 0) g.drawImage(tex, 0, 0, w, solid, x + shift(0, side), 0, w, solid);
      for (let y = solid; y < H; y += step) { const n = Math.min(step, H - y); g.drawImage(tex, 0, y, w, n, x + shift(y + 1, side), y, w, n); }
    };
    const leftEnd = Math.min(H, this.top * 2 + this.mine.length * this.row), rightEnd = Math.min(H, this.top * 2 + (this.theirs ?? []).length * this.row);
    const clip = (end, fn) => { g.save(); g.beginPath(); g.rect(-W, 0, W * 3, end); g.clip(); fn(); g.restore(); };
    clip(leftEnd, () => slice('shade', x0, 0)); if (this.theirs) clip(rightEnd, () => slice('shade', x0, 1));
    if (this.old && this.cut < 1) { g.save(); g.beginPath(); g.rect(-W, 0, W * 3, cutY); g.clip(); slice(this.left, x0, 0); g.restore(); g.save(); g.beginPath(); g.rect(-W, cutY, W * 3, H); g.clip(); slice(this.old, x0, 0); g.restore(); } else slice(this.left, x0, 0);
    if (this.theirs) slice(this.right, x0, 1);
    for (const c of this.chips) { g.save(); g.translate(c.x, c.y); g.rotate(c.a); g.globalAlpha = clamp(c.life * 2, 0, 1); g.fillStyle = '#F6DFAE'; g.beginPath(); g.moveTo(-c.s, 0); g.quadraticCurveTo(0, -c.s * .8, c.s, 0); g.quadraticCurveTo(0, -c.s * .2, -c.s, 0); g.fill(); g.restore(); }
  }
  // Pull the halves apart by hand; they spring back when let go.
  grab(on) { this.held = on; this.wake(); }
  pulled(p) { this.pull = clamp(p, 0, 1); this.pullSpeed = 0; if (calm.matches) this.draw(); else this.wake(); }
}

// The code after each line: the top of the tree over every line so far. Change line 3 and every code from 3 on is new.
export function codes(U, saved) { const { Tree, leaf, from64 } = U.inside, t = new Tree(); return saved.entries.map(e => { t.add(leaf(from64(e.mark))); return t.root(); }); }
