// node test/go.mjs: swaps seals and proofs with Go's own transparency log library and the witness library. Needs Go.
import assert from 'node:assert/strict'; import { execFileSync } from 'node:child_process'; import U from '../unfakeable.js';
const I = U.inside, dir = new URL('go/', import.meta.url).pathname; let done = 0;
for (const size of [1, 2, 7, 64, 100, 257]) {
  const r = U.record('goa-trip'); for (let i = 0; i < size; i++) r.add({ i });
  const w = U.witness({ name: 'meera', key: r.key }), kept = w.sign(r.handOver()), f = r.save(), tree = new I.Tree(); f.entries.forEach(e => tree.add(I.leaf(I.from64(e.mark))));
  const out = JSON.parse(execFileSync('go', ['run', '.'], { cwd: dir, maxBuffer: 1e8, input: JSON.stringify({ key: r.key, watch: w.key, seal: kept, secret: r.secret, marks: f.entries.map(e => e.mark), paths: f.entries.map((_, i) => r.receipt(i + 1).path), growths: f.entries.map((_, i) => tree.growth(i + 1).map(I.to64)) }) }));
  assert.equal(out.same, r.seal()); r.keep(out.same); // the same seal, byte for byte
  assert.ok(I.signedBy(I.readSeal(out.fresh), I.readOwnerKey(out.vk))); assert.equal(U.record({ secret: out.sk }).key, out.vk);
  done += 2 * size + 4;
}
console.log(`Go and unfakeable.js agree on ${done} seals, keys and proofs.`);
