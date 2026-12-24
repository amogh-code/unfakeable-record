import { sha256 } from '@noble/hashes/sha2.js';
import { randomBytes } from '@noble/hashes/utils.js';
import { bytes, canonical, fail, from64, parse, to64, Trouble } from './text.js';
import { Tree, checkGrowth, checkPath, leaf, same } from './tree.js';
import { cosign, makeSeal, ownerKeys, readOwnerKey, readSeal, readWitnessKey, signedByOwner, signedByWitness, witnessKeys } from './seal.js';

const FORMAT = 'unfakeable-record/1';
const copy = v => JSON.parse(JSON.stringify(v));
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const plain = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const count = (n, word) => `${n.toLocaleString('en')} ${word}${n === 1 ? '' : 's'}`;
const list = a => a.length < 2 ? String(a[0] ?? '') : a.length > 6 ? `${a.slice(0, 5).join(', ')} and ${a.length - 5} more` : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`;

// A line's mark is the SHA-256 of its time, its random salt and its words, written in one agreed way.
const body = e => own(e, 'note') ? { at: e.at, note: e.note, salt: e.salt } : { at: e.at, salt: e.salt, what: e.what };
const markOf = e => sha256(bytes(canonical(body(e))));
const isNote = n => plain(n) && Object.keys(n).sort().join() === 'blanked,why' && Number.isSafeInteger(n.blanked) && typeof n.why === 'string';

function shapeOf(e) {
  if (!plain(e) || !from64(e.mark, 32)) return null;
  const keys = Object.keys(e).sort().join();
  if (keys === 'blank,mark' && e.blank === true) return 'blank';
  if (typeof e.at !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/.test(e.at) || !from64(e.salt, 16)) return null;
  if (keys === 'at,mark,salt,what') return 'line';
  return keys === 'at,mark,note,salt' && isNote(e.note) ? 'note' : null;
}

/* ---------- keeping a record ---------- */

function record(options = {}) {
  if (typeof options === 'string') options = { name: options };
  const { saved, secret } = options;
  if (saved !== undefined && secret === undefined) fail('secret', 'To add to a saved record you need its secret key. To check one, use Unfakeable.check.');
  const keys = ownerKeys(options.name ?? 'record', secret), tree = new Tree(), seals = new Map();
  let entries = [];
  if (saved !== undefined) {
    // Going on from a changed record would sign the change, so look first.
    const file = open(saved), report = check(file, { key: keys.key, seals: options.seals, witnesses: options.witnesses });
    if (!report.ok) fail('changed', `This saved record doesn’t hold, so nothing was added to it. ${report.say}`, { report });
    entries = file.entries;
    for (const e of entries) tree.add(leaf(from64(e.mark)));
    for (const s of file.seals) keep(s);
  }
  function keep(text) {
    const s = readSeal(text), old = seals.get(s.size);
    if (!signedByOwner(s, readOwnerKey(keys.key))) fail('seal', 'That seal isn’t signed by this record’s key.');
    if (s.size > tree.size || !same(s.root, tree.root(s.size))) fail('two-stories', 'That seal belongs to a different history of this record.');
    // Keep every witness who signed at this size.
    if (old) { const known = new Set(readSeal(old).signatures.map(x => x.row)); seals.set(s.size, old + s.signatures.filter(x => !known.has(x.row)).map(x => x.row + '\n').join('')); }
    else seals.set(s.size, s.all);
  }
  function push(part) {
    const e = { at: new Date().toISOString(), salt: to64(randomBytes(16)), ...part }, mark = markOf(e);
    entries.push({ ...copy(body(e)), mark: to64(mark) }); tree.add(leaf(mark)); return entries.length;
  }
  const lineNo = n => Number.isInteger(n) && n >= 1 && n <= entries.length ? n - 1 : fail('line', `There is no line ${n}. Lines run from 1 to ${entries.length}.`);
  const seal = () => { if (!seals.has(tree.size)) seals.set(tree.size, makeSeal(keys, tree.size, tree.root())); return seals.get(tree.size); };
  return hide(keys.secret, {
    key: keys.key, name: keys.name,
    get size() { return entries.length; },
    get lines() { return view(entries); },
    add(what) { if (what === undefined) fail('value', 'There is nothing to add.'); return push({ what }); },
    seal,
    save() { seal(); return { format: FORMAT, key: keys.key, entries: copy(entries), seals: [...seals.keys()].sort((a, b) => a - b).map(k => seals.get(k)) }; },
    blank(n, why = '') {
      const i = lineNo(n), kind = shapeOf(entries[i]);
      if (kind === 'blank') fail('line', `Line ${n} is blank already.`);
      if (kind === 'note') fail('line', `Line ${n} says why another line is blank, so it has to stay.`);
      if (typeof why !== 'string') fail('value', 'Say why in words.');
      entries[i] = { mark: entries[i].mark, blank: true }; return push({ note: { blanked: n, why } });
    },
    receipt(n) { const i = lineNo(n); if (shapeOf(entries[i]) === 'blank') fail('line', `Line ${n} is blank, so there is nothing to show.`); return { line: n, entry: copy(entries[i]), path: tree.path(i).map(to64), seal: seal() }; },
    // What a witness needs to see that nothing before their last seal changed.
    handOver(last) {
      const s = last ? readSeal(last) : { size: 0 }; if (s.size > tree.size) fail('old-seal', 'They have seen more lines than this record holds.');
      return { from: s.size, path: tree.growth(s.size).map(to64), seal: seal() };
    },
    keep,
    toJSON() { return this.save(); },
  });
}
// The secret can be read as .secret, but never slips out with JSON.stringify, Object.keys or {...record}.
const hide = (secret, o) => Object.defineProperty(o, 'secret', { value: secret });
function view(entries) {
  const why = new Map(entries.filter(e => own(e, 'note')).map(e => [e.note.blanked, e]));
  return entries.map((e, i) => {
    if (own(e, 'blank')) { const n = why.get(i + 1); return { line: i + 1, blank: true, ...(n ? { why: n.note.why, blankedAt: n.at } : {}) }; }
    return own(e, 'note') ? { line: i + 1, at: e.at, note: copy(e.note) } : { line: i + 1, at: e.at, what: copy(e.what) };
  });
}

/* ---------- checking a record ---------- */

function open(saved) {
  const file = typeof saved === 'string' ? parse(saved) : saved;
  if (!plain(file) || file.format !== FORMAT || !Array.isArray(file.entries) || !Array.isArray(file.seals)) fail('format', 'That isn’t a saved Unfakeable Record.');
  return { ...file, entries: [...file.entries], seals: [...file.seals] };
}

function check(saved, options = {}) {
  if (!options.key) fail('key', 'A record can’t vouch for itself. Give the public key you got from its owner: check(saved, { key }).');
  const key = readOwnerKey(options.key), watchers = (options.witnesses ?? []).map(readWitnessKey), file = open(saved);
  const problems = [], warnings = [], size = file.entries.length, note = (code, say, more) => problems.push({ code, say, ...more });

  const extra = Object.keys(file).filter(k => !['format', 'key', 'entries', 'seals'].includes(k));
  if (extra.length) note('extra', `The file has parts that nothing protects: ${list(extra)}.`);
  if (file.key !== key.text) note('other-key', 'The key inside the file isn’t the key you trust.');

  // 1. Work every mark out again from the words themselves.
  const words = new Tree(), saidLeaves = [], off = [], blanks = [], notes = new Set(); let whole = true, before = '';
  file.entries.forEach((e, i) => {
    const kind = shapeOf(e);
    if (!kind) { whole = false; note('shape', `Line ${i + 1} isn’t a proper line.`, { line: i + 1 }); words.add(leaf(new Uint8Array(0))); saidLeaves.push(new Uint8Array(0)); return; }
    const said = from64(e.mark); let real = said;
    if (kind === 'blank') blanks.push(i + 1);
    else {
      try { real = markOf(e); } catch { real = new Uint8Array(0); }
      if (kind === 'note') notes.add(e.note.blanked);
      if (e.at < before) warnings.push({ code: 'clock', line: i + 1, say: `Line ${i + 1} is dated before the line above it.` }); before = e.at;
    }
    if (!same(real, said)) off.push(i + 1);
    words.add(leaf(real)); saidLeaves.push(said);
  });

  // 2. Collect every seal that the owner's key really signed.
  const good = [], take = (text, outside) => {
    let s; try { s = readSeal(text); } catch { s = null; }
    if (!s || !signedByOwner(s, key)) return note('bad-seal', outside ? 'A seal you kept isn’t signed by this record’s key.' : 'A seal in the file isn’t signed by the key you trust.');
    good.push({ ...s, outside: outside || watchers.some(w => signedByWitness(s, w) !== null) });
  };
  file.seals.forEach(s => take(s, false)); [].concat(options.seals ?? []).forEach(s => take(s, true));

  // 3. Every seal must fit the words as they are now.
  const holds = [], fails = [];
  for (const s of good) (s.size <= size && same(words.root(s.size), s.root) ? holds : fails).push(s);
  const top = a => a.reduce((m, s) => Math.max(m, s.size), 0), sealed = top(holds), first = fails.length ? Math.min(...fails.map(s => s.size)) : Infinity;
  let by = null;
  if (fails.length) {
    const marks = new Tree(); for (const m of saidLeaves) marks.add(leaf(m));
    const edits = fails.every(s => s.size <= size && same(marks.root(s.size), s.root)) && off.filter(n => n <= top(fails));
    // Which seals can say that the lines before the change are still the old ones? The ones you kept, always. The ones in
    // the file only when some of them fail too: seals that all agree with a rewritten file were made for the rewrite.
    const inside = !good.some(s => s.outside) || fails.some(s => !s.outside);
    const from = Math.max(0, ...holds.filter(s => s.outside || inside).map(s => s.size).filter(n => n < first)) + 1;
    // The owner's key signed this history and another one. Only the holder of the secret key can do that.
    if (holds.some(s => s.size >= first) || good.some(a => good.some(b => a.size === b.size && !same(a.root, b.root)))) by = 'key-holder';
    if (edits && edits.length) note('edited', `${edits.length > 1 ? 'Lines' : 'Line'} ${list(edits)} ${edits.length > 1 ? 'were' : 'was'} changed.`, { lines: edits });
    else if (first > size && from > size) note('cut-short', `Lines are missing from the end. A seal counts ${first} and the file has ${size}.`, { from: size + 1, to: first });
    else note('changed', from === first ? `The history was changed at line ${from}.` : `The history was changed somewhere in lines ${from} to ${first}.`, { from, to: first });
    if (by) note('two-stories', 'The secret key signed two different histories. Either its holder rewrote this record, or two copies of it were added to apart.');
  } else if (off.length) note('mark', `The code beside ${off.length > 1 ? 'lines' : 'line'} ${list(off)} was changed. The words still match the seal.`, { lines: off });
  if (!good.length) note('no-seal', 'No seal in the file is signed by the key you trust, so nothing in it is protected.');
  else if (whole && !fails.length && sealed < size) note('unsealed', `${size - sealed > 1 ? `Lines ${sealed + 1} to ${size} have` : `Line ${size} has`} no seal, so anyone could have added ${size - sealed > 1 ? 'them' : 'it'}.`, { from: sealed + 1, to: size });
  const torn = blanks.filter(n => !notes.has(n)); if (torn.length) note('torn', `${torn.length > 1 ? 'Lines' : 'Line'} ${list(torn)} ${torn.length > 1 ? 'were' : 'was'} blanked and no later line says so.`, { lines: torn });

  const vouched = top(holds.filter(s => s.outside)), ok = problems.length === 0;
  const say = !ok ? problems.map(p => p.say).join(' ')
    : `${count(size, 'line')}, nothing changed. ${vouched === size && size ? `Not even the owner could have rewritten ${size > 1 ? 'them' : 'it'}.` : vouched ? `The owner could still rewrite ${vouched + 1 === size ? `line ${size}` : `lines ${vouched + 1} to ${size}`}.` : 'But the owner could rewrite it, because nobody else’s seal was checked.'}`;
  return { ok, say, size, vouched, by, blanks, problems, warnings, lines: view(file.entries.filter(() => whole)) };
}

// One line, shown without the rest of the record.
function checkReceipt(receipt, options = {}) {
  if (!options.key) fail('key', 'Give the public key you got from the record’s owner: checkReceipt(receipt, { key }).');
  const key = readOwnerKey(options.key), r = typeof receipt === 'string' ? parse(receipt) : receipt, no = say => ({ ok: false, say });
  const kind = plain(r) && shapeOf(r.entry), path = plain(r) && Array.isArray(r.path) && r.path.length < 64 && r.path.map(p => from64(p, 32));
  if (!path || path.includes(null) || !Number.isSafeInteger(r.line) || r.line < 1 || (kind !== 'line' && kind !== 'note')) return no('That isn’t a whole receipt.');
  let s; try { s = readSeal(r.seal); } catch (e) { return no(e.message); }
  if (!signedByOwner(s, key)) return no('The seal on this receipt isn’t signed by the key you trust.');
  let mark; try { mark = markOf(r.entry); } catch { return no('That isn’t a whole receipt.'); }
  if (to64(mark) !== r.entry.mark || !checkPath(r.line - 1, s.size, leaf(mark), path, s.root)) return no(`This isn’t what line ${r.line} says.`);
  const seen = (options.witnesses ?? []).map(readWitnessKey).filter(w => signedByWitness(s, w) !== null).map(w => w.name);
  return { ok: true, say: `Line ${r.line} says exactly this, in a record of ${count(s.size, 'line')}.`, line: r.line, at: r.entry.at, size: s.size, witnesses: seen, ...(kind === 'line' ? { what: copy(r.entry.what) } : { note: copy(r.entry.note) }) };
}

/* ---------- somebody else keeps watch ---------- */

// A witness remembers the last seal it saw, and signs a new one only if the record grew from there.
function witness(options = {}) {
  if (!options.key) fail('key', 'Which record should it watch? Give its public key: witness({ name, key }).');
  const log = readOwnerKey(options.key), me = witnessKeys(options.name ?? 'witness', options.secret);
  let seen = null;
  if (options.seen) { seen = readSeal(options.seen); if (!signedByOwner(seen, log)) fail('seal', 'The last seal you gave isn’t signed by this record’s key.'); }
  return hide(me.secret, {
    key: me.key, name: me.name,
    get seen() { return seen && seen.all; },
    sign(handed) {
      const s = readSeal(plain(handed) ? handed.seal : handed), path = plain(handed) && Array.isArray(handed.path) ? handed.path.map(p => from64(p, 32)) : [];
      if (!signedByOwner(s, log)) fail('seal', 'That seal isn’t signed by the record’s key.');
      if (seen) {
        if (s.size < seen.size) fail('history-changed', `I have already seen ${seen.size} lines, and this seal counts ${s.size}. I won’t sign it.`, { seals: [seen.all, s.all] });
        if (s.size !== seen.size && (plain(handed) ? handed.from : 0) !== seen.size) fail('needs-proof', `Show me how it grew from line ${seen.size}: record.handOver(witness.seen).`);
        if (path.includes(null) || !checkGrowth(seen.size, s.size, path, seen.root, s.root)) fail('history-changed', `The first ${seen.size} lines aren’t the ones I saw. I won’t sign it.`, { seals: [seen.all, s.all] });
      }
      const signed = cosign(s, me, Math.floor(Date.now() / 1000)); seen = readSeal(signed); return signed;
    },
    toJSON() { return { key: me.key, seen: seen && seen.all }; },
  });
}

// Two people compare the seals they were given.
function compare(a, b, options = {}) {
  if (!options.key) fail('key', 'Give the public key of the record: compare(sealA, sealB, { key }).');
  const key = readOwnerKey(options.key), [x, y] = [a, b].map(t => { const s = readSeal(t); return signedByOwner(s, key) ? s : fail('seal', 'One of those seals isn’t signed by the record’s key.'); });
  if (x.size !== y.size) return { verdict: 'check-both', say: `One seal counts ${x.size} and the other ${y.size}. Check the record against both.` };
  return same(x.root, y.root) ? { verdict: 'same', say: `You were both shown the same ${count(x.size, 'line')}.` } : { verdict: 'two-stories', say: `You were shown two different histories, both signed with the record’s key. These two seals prove it.` };
}

// For tests, and for reading other people's transparency logs.
const inside = { Tree, leaf, checkPath, checkGrowth, readSeal, readOwnerKey, signedBy: (seal, key) => signedByOwner({ ...seal, name: key.name }, key), from64, to64, sha256, canonical, sealWith: (secret, size, root) => makeSeal(ownerKeys(undefined, secret), size, root) };

export default { version: __VERSION__, record, check, checkReceipt, witness, compare, Error: Trouble, inside };
