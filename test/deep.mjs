// node test/deep.mjs: the long runs, about two minutes on four cores. Writes results.json.
import fs from 'node:fs'; import { isDeepStrictEqual as eq } from 'node:util'; import { execFile, execFileSync } from 'node:child_process'; import U from '../unfakeable.js'; import { kitty, remark } from '../attacks.mjs';
let seed = 20261224; const rnd = n => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) % n; };
const copy = v => JSON.parse(JSON.stringify(v)), part = +process.argv[2], T = 1, out = { date: new Date().toISOString().slice(0, 10), command: 'node test/deep.mjs' };
const make = n => { const r = U.record('goa-trip'); for (let i = 0; i < n; i++) { r.add({ ...kitty[i % 8], n: i }); if (rnd(2)) r.seal(); } return r; };

if (!part) { // run the parts side by side
  const parts = await Promise.all([1, 2, 3, 4].map(n => new Promise((ok, no) => execFile('node', [new URL(import.meta.url).pathname, n], (e, text) => e ? no(e) : ok(JSON.parse(text))))));
  Object.assign(out, ...parts);
}

// 1. Change one character anywhere in the saved file. If it still passes, every line must read exactly as before.
if (part === 1) { const o = { tried: 0, caught: 0, harmless: 0, missed: 0 }, chars = 'abcXYZ0189+/= {}[]",:\\n-—é';
  for (let b = 0; b < 20 * T; b++) { const r = make(12), text = JSON.stringify(r), want = r.lines, key = r.key;
    for (let i = 0; i < 1000; i++) { const p = rnd(text.length), c = chars[rnd(chars.length)]; if (text[p] === c) { i--; continue; }
      o.tried++; let ok = false, lines; try { const c2 = U.check(text.slice(0, p) + c + text.slice(p + 1), { key }); ok = c2.ok; lines = c2.lines; } catch { /* refused */ }
      if (!ok) o.caught++; else if (eq(lines, want)) o.harmless++; else o.missed++; } }
  out.letters = o;  }

// 2. Whole forgeries: one to four random changes, tidied up so the file agrees with itself. The checker holds the newest seal.
if (part === 2) { const o = { tried: 0, missed: 0 };
  while (o.tried < 20000 * T) { const r = make(3 + rnd(14)), f0 = r.save(), want = r.lines, last = r.seal(), key = r.key;
    for (let i = 0; i < 400; i++) { const f = copy(f0), e = f.entries;
      for (let k = 1 + rnd(4); k--;) { const at = rnd(e.length || 1), kind = rnd(8); if (!e.length) break;
        if (kind === 0) { if (e[at].what?.who) e[at].what.rupees = rnd(9000); } else if (kind === 1) e.splice(at, 1); else if (kind === 2) e.splice(at, 0, copy(e[rnd(e.length)])); else if (kind === 3) { const b = rnd(e.length); [e[at], e[b]] = [e[b], e[at]]; }
        else if (kind === 4) { if (e[at].at) e[at].at = '2020-01-01T00:00:00Z'; } else if (kind === 5) e[at] = { mark: e[at].mark, blank: true }; else if (kind === 6) e.length = at; else if (e[at].what) e[at].what = 'x'; }
      if (rnd(4)) f.entries = f.entries.map(x => x.blank ? x : remark(U, x)); if (rnd(2)) f.seals = f.seals.filter(() => rnd(2));
      const c = U.check(f, { key, seals: [last] }); if (eq(f.entries, f0.entries)) { if (!c.ok) o.missed++; continue; } o.tried++; if (c.ok) o.missed++; } }
  out.forgeries = o;  }

// 3. The owner rewrites with the real key. The checker holds one older seal.
if (part === 3) { const o = { tried: 0, missed: 0, allowed: 0 };
  while (o.tried < 5000 * T) { const n = 4 + rnd(12), k = 1 + rnd(n), base = Array.from({ length: n }, (_, i) => ({ ...kitty[i % 8], n: i })), r = U.record('goa-trip'); let kept; base.forEach((l, i) => { r.add(l); if (i + 1 === k) kept = r.seal(); }); const f0 = r.save();
    for (let i = 0; i < 25; i++) { const f = copy(f0), at = rnd(n); f.entries[at].what.rupees = 1 + rnd(9000) + 10000; const g = { ...f, entries: f.entries.map(e => remark(U, e)) }, keys = r.secret;
      const t = new U.inside.Tree(); g.entries.forEach(e => t.add(U.inside.leaf(U.inside.from64(e.mark)))); g.seals = [resign(keys, n, t.root())];
      const c = U.check(g, { key: r.key, seals: [kept] }); o.tried++; if (at < k ? c.ok : !c.ok) o.missed++; if (at >= k) o.allowed++; } }
  out.owner = o;  }

// 4. False alarms: honest records saved, reshuffled, reindented, reopened, blanked and witnessed.
if (part === 4) { const o = { tried: 0, alarms: 0 }, mix = v => Array.isArray(v) ? v.map(mix) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(() => rnd(2) - .5).map(([a, b]) => [a, mix(b)])) : v;
  while (o.tried < 10000 * T) { let r = make(1 + rnd(20)); const w = U.witness({ name: 'meera', key: r.key }); if (rnd(2)) r.keep(w.sign(r.handOver())); if (rnd(3) === 0) r.blank(1 + rnd(r.size), 'asked'); let text = JSON.stringify(r.save()); r = U.record({ saved: text, secret: r.secret }); r.add('later'); const f = r.save();
    for (let i = 0; i < 20; i++) { const c = U.check(JSON.stringify(mix(f), null, rnd(4)), { key: r.key, witnesses: [w.key], seals: rnd(2) ? [r.seal()] : [] }); o.tried++; if (!c.ok) o.alarms++; } }
  out.honest = o;  }

// 5. Speed here, and what a line costs.
if (!part) { const n = 100000, r = U.record('big'); let t = performance.now(); for (let i = 0; i < n; i++) r.add({ ...kitty[i % 8], n: i }); const add = performance.now() - t, text = JSON.stringify(r), bare = Array.from({ length: n }, (_, i) => ({ ...kitty[i % 8], n: i })); t = performance.now(); const ok = U.check(text, { key: r.key }).ok; const check = performance.now() - t;
  out.speed = { lines: n, ok, checkSeconds: +(check / 1000).toFixed(2), addMicroseconds: +(add / n * 1000).toFixed(1), bytesPerLine: Math.round((text.length - JSON.stringify(bare).length) / n), receiptBytes: JSON.stringify(r.receipt(50000)).length }; console.log(out.speed); }
if (part) { delete out.date; delete out.command; console.log(JSON.stringify(out)); process.exit(); }
try { out.go = execFileSync('node', [new URL('go.mjs', import.meta.url).pathname]).toString().trim(); console.log(out.go); } catch { console.log('Go was not checked: it needs Go.'); }
console.log(out);
fs.writeFileSync(new URL('../results.json', import.meta.url), JSON.stringify(out, null, 1));
function resign(secret, size, root) { const s = U.inside.sealWith(secret, size, root); return s; }
