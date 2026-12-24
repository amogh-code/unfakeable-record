// node tools/golog.mjs: saves a small piece of sum.golang.org, the public log of every Go package, to golog.json.
import fs from 'node:fs'; import U from '../unfakeable.js';
const { Tree, readSeal, from64, to64 } = U.inside, at = 'https://sum.golang.org/', get = async (p, how) => { const r = await fetch(at + p); if (!r.ok) throw Error(p + ' ' + r.status); return how === 'text' ? r.text() : new Uint8Array(await r.arrayBuffer()); };
const found = (await get('lookup/golang.org/x/text@v0.3.0', 'text')), [head, ...rest] = found.split('\n\n'), line = +head.split('\n')[0], text = head.split('\n').slice(1).join('\n') + '\n';
const trim = s => { const r = readSeal(s); return r.text + '\n' + r.signatures.filter(x => x.sig.length === 64).map(x => x.row + '\n').join(''); }; // leave out signatures of kinds we don't read
const old = trim(rest.join('\n\n')), now = trim(await get('latest', 'text')), size = readSeal(now).size, tiles = new Map();
const name = n => { let s = String(n % 1000).padStart(3, '0'); while (n >= 1000) { n = Math.floor(n / 1000); s = `x${String(n % 1000).padStart(3, '0')}/${s}`; } return s; };
async function block(k, i) { // the top of the i-th block of 2^k lines
  const L = Math.floor(k / 8), h = k % 8, first = i * 2 ** h, T = Math.floor(first / 256), id = `${L}/${T}`;
  if (!tiles.has(id)) { const have = Math.floor(size / 2 ** (8 * L)) - T * 256; tiles.set(id, await get(`tile/8/${L}/${name(T)}${have < 256 ? '.p/' + have : ''}`)); }
  const t = new Tree(); for (let j = 0; j < 2 ** h; j++) { const o = (first % 256 + j) * 32; t.add(tiles.get(id).slice(o, o + 32)); } return t.root();
}
class Far extends Tree { constructor() { super(); this.have = new Map(); } top(lo, hi) { const k = Math.log2(hi - lo); if (!Number.isInteger(k)) return super.top(lo, hi); const id = `${k}/${lo / (hi - lo)}`; if (!this.have.has(id)) throw { k, i: lo / (hi - lo), id }; return this.have.get(id); } }
const far = new Far(), ask = async fn => { for (;;) try { return fn(); } catch (e) { if (!e.id) throw e; far.have.set(e.id, await block(e.k, e.i)); } };
const path = await ask(() => far.path(line, size)), growth = await ask(() => far.growth(readSeal(old).size, size)), root = await ask(() => far.root(size));
console.log('our root is theirs:', to64(root) === to64(readSeal(now).root), size.toLocaleString('en'), 'lines');
fs.writeFileSync(new URL('../golog.json', import.meta.url), JSON.stringify({ from: 'https://sum.golang.org', saved: new Date().toISOString().slice(0, 10), key: 'sum.golang.org+033de0ae+Ac4zctda0e5eza+HJyk9SxEdh+s3Ux18htTTAD8OuAn8', line, text, old, now, path: path.map(to64), growth: growth.map(to64) }, null, 1));
