// The Merkle tree of RFC 6962 (Certificate Transparency), and its proofs as checked in RFC 9162.
// Sizes can pass 2^31, so there is no bit arithmetic on them.
import { sha256 } from '@noble/hashes/sha2.js';

const join = (first, a, b) => { const out = new Uint8Array(1 + a.length + (b ? b.length : 0)); out[0] = first; out.set(a, 1); if (b) out.set(b, 1 + a.length); return sha256(out); };
export const leaf = data => join(0, data);
export const node = (a, b) => join(1, a, b);
export const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

// A tree that only grows. levels[k][i] is the top of the i-th full block of 2^k leaves.
export class Tree {
  constructor() { this.levels = [[]]; }
  get size() { return this.levels[0].length; }
  add(leafHash) {
    let k = 0, h = leafHash; this.levels[0].push(h);
    while (this.levels[k].length % 2 === 0) {
      const row = this.levels[k]; h = node(row[row.length - 2], row[row.length - 1]); k++;
      (this.levels[k] ??= []).push(h);
    }
  }
  // The top of leaves from lo up to hi. lo always starts a block at least that long.
  top(lo, hi) {
    const n = hi - lo; if (n === 0) return sha256(new Uint8Array(0));
    const k = Math.log2(n); if (Number.isInteger(k)) return this.levels[k][lo / n];
    const cut = lo + split(n); return node(this.top(lo, cut), this.top(cut, hi));
  }
  root(size = this.size) { return this.top(0, size); }
  // Is this leaf in the tree of this size?
  path(index, size = this.size) {
    const walk = (i, lo, hi) => {
      if (hi - lo === 1) return [];
      const cut = lo + split(hi - lo);
      return i < cut ? [...walk(i, lo, cut), this.top(cut, hi)] : [...walk(i, cut, hi), this.top(lo, cut)];
    };
    return walk(index, 0, size);
  }
  // Does the tree of size `to` start with the tree of size `from`?
  growth(from, to = this.size) {
    if (from === 0 || from === to) return [];
    const walk = (m, lo, hi, whole) => {
      if (m === hi - lo) return whole ? [] : [this.top(lo, hi)];
      const k = split(hi - lo);
      return m <= k ? [...walk(m, lo, lo + k, whole), this.top(lo + k, hi)] : [...walk(m - k, lo + k, hi, false), this.top(lo, lo + k)];
    };
    return walk(from, 0, to, true);
  }
}
const split = n => { let k = 1; while (k * 2 < n) k *= 2; return k; };
const half = n => Math.floor(n / 2), odd = n => n % 2 === 1;

// RFC 9162, 2.1.3.2
export function checkPath(index, size, leafHash, path, root) {
  if (index >= size) return false;
  let f = index, s = size - 1, r = leafHash;
  for (const p of path) {
    if (s === 0) return false;
    if (odd(f) || f === s) { r = node(p, r); while (!odd(f) && f !== 0) { f = half(f); s = half(s); } } else r = node(r, p);
    f = half(f); s = half(s);
  }
  return s === 0 && same(r, root);
}

// RFC 9162, 2.1.4.2
export function checkGrowth(from, to, path, oldRoot, newRoot) {
  if (from > to) return false;
  if (from === to) return path.length === 0 && same(oldRoot, newRoot);
  if (from === 0) return path.length === 0 && same(oldRoot, sha256(new Uint8Array(0)));
  if (path.length === 0) return false;
  const list = Number.isInteger(Math.log2(from)) ? [oldRoot, ...path] : path;
  let f = from - 1, s = to - 1;
  while (odd(f)) { f = half(f); s = half(s); }
  let a = list[0], b = list[0];
  for (const p of list.slice(1)) {
    if (s === 0) return false;
    if (odd(f) || f === s) { a = node(p, a); b = node(p, b); while (!odd(f) && f !== 0) { f = half(f); s = half(s); } } else b = node(b, p);
    f = half(f); s = half(s);
  }
  return s === 0 && same(a, oldRoot) && same(b, newRoot);
}
