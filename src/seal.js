// Seals and keys, in the formats that real transparency logs use:
// c2sp.org/signed-note, c2sp.org/tlog-checkpoint and c2sp.org/tlog-cosignature (Ed25519).
import { ed25519 } from '@noble/curves/ed25519.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytes, fail, from64, hex, to64 } from './text.js';

const OWNER = 1, WITNESS = 4;
const cat = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
const idOf = (name, body) => sha256(cat(bytes(name + '\n'), body)).slice(0, 4);
const goodName = name => typeof name === 'string' && /^[^\s+\u0000-\u001f]{1,255}$/u.test(name);

export function makeKeys(name, type, secretText) {
  let seed;
  if (secretText !== undefined) {
    const m = typeof secretText === 'string' && /^PRIVATE\+KEY\+([^\s+]+)\+([0-9a-f]{8})\+([A-Za-z0-9+/=]+)$/.exec(secretText.trim()), body = m && from64(m[3], 33);
    if (!body || body[0] !== type) fail('secret', 'That isn’t a secret key made by this file.');
    name = m[1]; seed = body.slice(1);
    if (hex(idOf(name, cat([type], ed25519.getPublicKey(seed)))) !== m[2]) fail('secret', 'That secret key is damaged.');
  } else { if (!goodName(name)) fail('name', 'Give it a short name with no spaces and no plus sign, like “goa-trip”.'); seed = ed25519.utils.randomSecretKey(); }
  const body = cat([type], ed25519.getPublicKey(seed)), id = idOf(name, body);
  return { name, id, key: `${name}+${hex(id)}+${to64(body)}`, secret: `PRIVATE+KEY+${name}+${hex(id)}+${to64(cat([type], seed))}`, sign: message => ed25519.sign(message, seed) };
}
export const ownerKeys = (name, secret) => makeKeys(name, OWNER, secret);
export const witnessKeys = (name, secret) => makeKeys(name, WITNESS, secret);

function readKey(text, type) {
  const m = typeof text === 'string' && /^([^\s+]+)\+([0-9a-f]{8})\+([A-Za-z0-9+/=]+)$/.exec(text.trim()), body = m && from64(m[3], 33);
  if (!body || body[0] !== type || hex(idOf(m[1], body)) !== m[2]) fail('key', type === OWNER ? 'That isn’t a record’s public key. It looks like name+1a2b3c4d+AQ…' : 'That isn’t a witness’s public key. It looks like name+1a2b3c4d+BA…');
  return { name: m[1], id: m[2], text: text.trim(), point: body.slice(1) };
}
export const readOwnerKey = text => readKey(text, OWNER);
export const readWitnessKey = text => readKey(text, WITNESS);

const line = (name, id, sig) => `— ${name} ${to64(cat(id, sig))}\n`;
export function makeSeal(keys, size, root) {
  const text = `${keys.name}\n${size}\n${to64(root)}\n`;
  return `${text}\n${line(keys.name, keys.id, keys.sign(bytes(text)))}`;
}

// Take a seal apart. This does not check any signature. Line ends and blank edges may have been changed by email.
export function readSeal(seal) {
  const bad = () => fail('seal', 'That isn’t a whole seal. A seal is a name, a count, a code, an empty line and a signature.');
  if (typeof seal !== 'string') bad();
  const all = seal.replace(/\r\n/g, '\n').trim() + '\n', gap = all.lastIndexOf('\n\n'); if (gap < 0) bad();
  const text = all.slice(0, gap + 1), rows = text.slice(0, -1).split('\n'), root = from64(rows[2], 32);
  if (!goodName(rows[0]) && !/^[^\u0000-\u001f]+$/.test(rows[0])) bad();
  if (!/^(0|[1-9]\d{0,15})$/.test(rows[1] ?? '') || !Number.isSafeInteger(+rows[1]) || !root || rows.slice(3).some(r => !r)) bad();
  const signatures = all.slice(gap + 2, -1).split('\n').map(row => { const m = /^— ([^\s+]+) ([A-Za-z0-9+/=]+)$/.exec(row), b = m && from64(m[2]); if (!b || b.length < 5) bad(); return { name: m[1], id: hex(b.slice(0, 4)), sig: b.slice(4), row }; });
  return { all, text, name: rows[0], size: +rows[1], root, signatures };
}
const verify = (sig, message, point) => { try { return sig.length === 64 && ed25519.verify(sig, message, point, { zip215: false }); } catch { return false; } };

export function signedByOwner(seal, key) {
  const mine = seal.signatures.filter(s => s.name === key.name && s.id === key.id);
  return seal.name === key.name && mine.length > 0 && mine.every(s => verify(s.sig, bytes(seal.text), key.point));
}
const stamped = (when, text) => bytes(`cosignature/v1\ntime ${when}\n${text}`);
// When did this witness sign? null if it didn't, or if the signature is wrong.
export function signedByWitness(seal, key) {
  for (const s of seal.signatures) if (s.name === key.name && s.id === key.id && s.sig.length === 72) {
    const when = Number(new DataView(s.sig.buffer, s.sig.byteOffset, 8).getBigUint64(0));
    if (verify(s.sig.slice(8), stamped(when, seal.text), key.point)) return when;
  }
  return null;
}
export function cosign(seal, keys, when) {
  const time = new Uint8Array(8); new DataView(time.buffer).setBigUint64(0, BigInt(when));
  const others = seal.signatures.filter(s => !(s.name === keys.name && s.id === hex(keys.id))).map(s => s.row + '\n').join('');
  return `${seal.text}\n${others}${line(keys.name, keys.id, cat(time, keys.sign(stamped(when, seal.text))))}`;
}
