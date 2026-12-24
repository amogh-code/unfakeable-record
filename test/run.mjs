// node test/run.mjs: the attacks, the published test vectors and the everyday uses, in Node.
import assert from 'node:assert/strict'; import fs from 'node:fs'; import crypto from 'node:crypto'; import { createRequire } from 'node:module';
import { attacks, attempt } from '../attacks.mjs';
import esm from '../unfakeable.js';
const U = createRequire(import.meta.url)('../unfakeable.js'), I = U.inside; assert.equal(U, esm);
let n = 0; const t = (name, fn) => { try { fn(); n++; } catch (e) { console.log('FAILED', name, '\n ', String(e.message).slice(0, 600)); process.exitCode = 1; } };
const hex = b => Buffer.from(b).toString('hex'), code = (c, fn) => assert.throws(fn, e => e.code === c || assert.fail(`${e.code}: ${e.message}`));

for (const a of attacks) t(a.title, () => { const r = attempt(a, U); assert.ok(r.right, r.saw); });

t('RFC 6962 trees, from the Certificate Transparency test data', () => {
  const leaves = ['', '00', '10', '2021', '3031', '40414243', '5051525354555657', '606162636465666768696a6b6c6d6e6f'].map(h => Buffer.from(h, 'hex'));
  const roots = ['6e340b9cffb37a989ca544e6bb780a2c78901d3fb33738768511a30617afa01d', 'fac54203e7cc696cf0dfcb42c92a1d9dbaf70ad9e621f4bd8d98662f00e3c125', 'aeb6bcfe274b70a14fb067a5e5578264db0fa9b51af5e0ba159158f329e06e77', 'd37ee418976dd95753c1c73862b9398fa2a2cf9b4ff0fdfe8b30cd95209614b7', '4e3bbb1f7b478dcfe71fb631631519a3bca12c9aefca1612bfce4c13a86264d4', '76e67dadbcdf1e10e1b74ddc608abd2f98dfb16fbce75277b5232a127f2087ef', 'ddb89be403809e325750d3d263cd78929c2942b7942a34b77e122c9594a74c8c', '5dc9da79a70659a9ad559cb701ded9a2ab9d823aad2f4960cfe370eff4604328'];
  const tree = new I.Tree(); assert.equal(hex(tree.root()), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  leaves.forEach((l, i) => { tree.add(I.leaf(l)); assert.equal(hex(tree.root()), roots[i]); });
});
t('every proof in trees up to 40 lines, and none that should fail', () => {
  const tree = new I.Tree(), L = []; for (let i = 0; i < 40; i++) { L.push(I.leaf(Buffer.from([i]))); tree.add(L[i]); }
  for (let s = 1; s <= 40; s++) {
    for (let i = 0; i < s; i++) { const p = tree.path(i, s), r = tree.root(s); assert.ok(I.checkPath(i, s, L[i], p, r)); assert.ok(!I.checkPath(i, s, L[(i + 1) % 40], p, r)); assert.ok(!I.checkPath((i + 1) % s, s, L[i], p, r) || s === 1); assert.ok(!I.checkPath(i, s, L[i], [...p, r], r)); if (p.length) assert.ok(!I.checkPath(i, s, L[i], p.slice(1), r)); }
    for (let m = 0; m <= s; m++) { const p = tree.growth(m, s); assert.ok(I.checkGrowth(m, s, p, tree.root(m), tree.root(s)), `${m} to ${s}`); if (m && m < s) { assert.ok(!I.checkGrowth(m, s, p, L[0].map(x => x ^ 1), tree.root(s))); assert.ok(!I.checkGrowth(m, s, [...p, L[0]], tree.root(m), tree.root(s))); } }
  }
});
t('RFC 8785 writing', () => {
  assert.equal(I.canonical({ numbers: [333333333.33333329, 1E30, 4.50, 2e-3, 0.000000000000000000000000001], string: '\u20ac$\u000F\u000aA\'\u0042\u0022\u005c\\\"/', literals: [null, true, false] }), '{"literals":[null,true,false],"numbers":[333333333.3333333,1e+30,4.5,0.002,1e-27],"string":"€$\\u000f\\nA\'B\\"\\\\\\\\\\"/"}');
  assert.equal(I.canonical({ '\u20ac': 1, '\r': 2, '\ufb33': 3, 1: 4, '\ud83d\ude00': 5, '\u0080': 6, '\u00f6': 7 }), '{"\\r":2,"1":4,"\u0080":6,"ö":7,"€":1,"😀":5,"\ufb33":3}');
  assert.equal(I.canonical(-0), '0');
});
t('the example in the signed-note standard', () => {
  const key = I.readOwnerKey('example.com/foo+530d903a+AekyeRrm56hApGFkyQR4ZCbV54Id2LKaANYcrnKv3U2k');
  assert.equal(key.name, 'example.com/foo'); code('key', () => I.readOwnerKey('example.com/foo+530d903b+AekyeRrm56hApGFkyQR4ZCbV54Id2LKaANYcrnKv3U2k'));
});
t('a real public log: 74 million Go packages', () => {
  const g = JSON.parse(fs.readFileSync(new URL('../golog.json', import.meta.url))), key = I.readOwnerKey(g.key), a = I.readSeal(g.old), b = I.readSeal(g.now);
  assert.ok(I.signedBy(a, key) && I.signedBy(b, key));
  assert.ok(I.checkPath(g.line, b.size, I.leaf(new TextEncoder().encode(g.text)), g.path.map(p => I.from64(p)), b.root));
  assert.ok(!I.checkPath(g.line, b.size, I.leaf(new TextEncoder().encode(g.text.replace('g61', 'g62'))), g.path.map(p => I.from64(p)), b.root));
  assert.ok(I.checkGrowth(a.size, b.size, g.growth.map(p => I.from64(p)), a.root, b.root));
});
t('node:crypto agrees about the signature', () => {
  const r = U.record('x'); r.add(1); const s = I.readSeal(r.seal()), k = I.readOwnerKey(r.key), der = Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), k.point]);
  assert.ok(crypto.verify(null, Buffer.from(s.text), crypto.createPublicKey({ key: der, format: 'der', type: 'spki' }), s.signatures[0].sig));
});
t('a day in its life', () => {
  const r = U.record({ name: 'diary' }); assert.equal(r.add({ a: 1, b: [1, null, 'é'] }), 1); r.seal(); r.add('two'); r.blank(1, 'private'); assert.equal(r.size, 3);
  const text = JSON.stringify(r); assert.ok(!text.includes('PRIVATE')); assert.ok(!JSON.stringify({ ...r }).includes('PRIVATE'));
  const c = U.check(text, { key: r.key, seals: [r.seal()] }); assert.ok(c.ok, c.say); assert.deepEqual(c.blanks, [1]); assert.equal(c.vouched, 3); assert.equal(c.lines[0].why, 'private'); assert.equal(c.lines[1].what, 'two');
  const again = U.record({ saved: text, secret: r.secret }); again.add(4); assert.ok(U.check(again.save(), { key: r.key, seals: [r.seal()] }).ok);
  assert.ok(U.checkReceipt(JSON.stringify(again.receipt(2)), { key: r.key }).ok); code('line', () => again.receipt(1)); code('line', () => again.blank(1)); code('line', () => again.blank(3)); code('line', () => again.blank(9));
});
t('names in another order, as databases store them, are not an edit', () => { const r = U.record('x'); r.add({ b: 1, a: 2, 3: 4 }); const f = r.save(); f.entries[0] = Object.fromEntries(Object.entries(f.entries[0]).reverse()); f.entries[0].what = { a: 2, 3: 4, b: 1 }; assert.ok(U.check(JSON.stringify(f, null, 2), { key: r.key }).ok); });
t('a seal that went through email', () => { const r = U.record('x'); r.add(1); assert.ok(U.check(r.save(), { key: ` ${r.key}\n`, seals: ['\n' + r.seal().replace(/\n/g, '\r\n') + '  '] }).ok); });
t('it points at the line', () => {
  const r = U.record('x'); for (let i = 0; i < 9; i++) { r.add(i); if (i % 3 === 2) r.seal(); } const f = r.save(); f.entries.splice(4, 1);
  const p = U.check(f, { key: r.key }).problems.find(p => p.code === 'changed'); assert.deepEqual([p.from, p.to], [4, 6]);
  const g = r.save(); g.entries[1].what = 'x'; g.entries[7].what = 'y'; assert.deepEqual(U.check(g, { key: r.key }).problems[0].lines, [2, 8]);
});
t('a rewritten file cannot point the blame at the wrong line', () => {
  const r = U.record('x'), n = U.record({ secret: r.secret }); for (let i = 0; i < 6; i++) { r.add(i); n.add(i ? i : 'other'); if (i < 5) n.seal(); }
  const c = U.check(n.save(), { key: r.key, seals: [r.seal()] }), p = c.problems.find(p => p.code === 'changed'); assert.deepEqual([p.from, p.to, c.by], [1, 6, 'key-holder']);
});
t('things that cannot be written down are refused', () => { const r = U.record('x'); for (const v of [undefined, NaN, Infinity, () => 1, 1n, Symbol('a'), new Date(), new Map(), { a: undefined }, '\ud800', { '\udc00': 1 }]) code('value', () => r.add(v)); const loop = {}; loop.a = loop; code('value', () => r.add(loop)); assert.equal(r.size, 0); });
t('clear trouble', () => {
  const r = U.record('x'); r.add(1); const f = r.save();
  code('key', () => U.check(f)); code('key', () => U.check(f, { key: 'hello' })); code('not-json', () => U.check('{', { key: r.key })); code('format', () => U.check({}, { key: r.key })); code('name', () => U.record('two words')); code('secret', () => U.record({ saved: f })); code('secret', () => U.record({ secret: 'x' }));
  const e = structuredClone(f); e.entries[0].what = 2; code('changed', () => U.record({ saved: e, secret: r.secret }));
  const other = U.record({ secret: r.secret }); other.add(2); code('two-stories', () => r.keep(other.seal())); code('seal', () => r.keep('hi')); code('seal', () => U.compare('a', 'b', { key: r.key }));
  for (const bad of [null, 1, 'x', [], { blank: true }, { ...f.entries[0], more: 1 }, { ...f.entries[0], at: 'today' }]) assert.equal(U.check({ ...f, entries: [bad] }, { key: r.key }).ok, false);
  const { signatures } = I.readSeal(r.seal()); assert.equal(signatures.length, 1);
});
t('a witness over many visits, and after a restart', () => {
  const r = U.record('x'); let w = U.witness({ name: 'w', key: r.key });
  for (let i = 1; i <= 30; i++) { r.add(i); if (i % 4 === 1) { r.keep(w.sign(r.handOver(w.seen))); w = U.witness({ key: r.key, secret: w.secret, seen: w.seen }); } }
  const c = U.check(r.save(), { key: r.key, witnesses: [w.key] }); assert.ok(c.ok); assert.equal(c.vouched, 29); code('needs-proof', () => w.sign(r.seal()));
  assert.ok(U.checkReceipt(r.receipt(7), { key: r.key, witnesses: [w.key] }).witnesses.length === 0); assert.ok(w.sign(r.handOver(w.seen))); code('history-changed', () => w.sign({ ...r.handOver(), seal: U.check(r.save(), { key: r.key }) && r.save().seals[0] }));
});
t('an empty record', () => { const r = U.record('x'); assert.ok(U.check(r.save(), { key: r.key }).ok); });
console.log(process.exitCode ? 'Something failed.' : `${n} tests passed, ${attacks.length} of them attacks.`);
