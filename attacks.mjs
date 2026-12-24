// The same attacks run on test.html and in test/run.mjs. `expect` is what we claim; run() does the attack for real
// and says whether it was beaten, with the record before and after so that both can be drawn.
const copy = v => JSON.parse(JSON.stringify(v));
export const kitty = [
  { who: 'Asha', did: 'put in', rupees: 4000 }, { who: 'Kabir', did: 'put in', rupees: 4000 }, { who: 'Meera', did: 'paid the train', rupees: 3260 },
  { who: 'Asha', did: 'paid the room', rupees: 5400 }, { who: 'Kabir', did: 'owes Meera', rupees: 1200 }, { who: 'Meera', did: 'paid dinner', rupees: 1850 },
  { who: 'Kabir', did: 'paid scooters', rupees: 900 }, { who: 'Asha', did: 'put in', rupees: 1000 },
];

export function world(U) {
  const rec = U.record('goa-trip'); for (const l of kitty) { rec.add(copy(l)); rec.seal(); }
  const meera = U.witness({ name: 'meera', key: rec.key }), kept = meera.sign(rec.handOver());
  return { U, rec, key: rec.key, meera, kept, before: rec.save() };
}
// The best forgery without the secret key: change the words, then work every mark out again so the file agrees with itself.
export function remark(U, e) {
  const { mark, ...b } = e; return { ...e, mark: U.inside.to64(U.inside.sha256(new TextEncoder().encode(U.inside.canonical(b)))) };
}
const forge = (w, change) => { const f = copy(w.before); f.entries = change(f.entries) ?? f.entries; f.entries = f.entries.map(e => e.blank ? e : remark(w.U, e)); return f; };
const rewrite = (w, change) => { const lines = copy(kitty), next = w.U.record({ secret: w.rec.secret }); for (const l of change(lines) ?? lines) { next.add(l); next.seal(); } return next; };
const look = (w, file, more = {}) => { const r = w.U.check(file, { key: w.key, ...more }); return { beaten: r.ok, saw: r.say, before: w.before, after: file }; };
const caught = (w, after, fn) => { try { fn(); return { beaten: true, saw: 'Nothing complained.', before: w.before, after }; } catch (e) { return { beaten: false, saw: e.message, before: w.before, after }; } };

export const attacks = [
  { id: 'one', expect: 'holds', title: 'Change one number', how: 'Kabir’s 1,200 becomes 120, right in the file.',
    run: w => { const f = copy(w.before); f.entries[4].what.rupees = 120; return look(w, f); } },
  { id: 'clean', expect: 'holds', title: 'Change it and tidy up', how: 'The same, but every code in the file is worked out again to match.',
    run: w => look(w, forge(w, e => { e[4].what.rupees = 120; })) },
  { id: 'letter', expect: 'holds', title: 'Swap in a lookalike letter', how: 'The K in Kabir becomes the Cyrillic К. It looks the same.',
    run: w => look(w, forge(w, e => { e[4].what.who = 'Кabir'; })) },
  { id: 'gone', expect: 'holds', title: 'Take a line out', how: 'Line 5 never happened.', run: w => look(w, forge(w, e => { e.splice(4, 1); })) },
  { id: 'in', expect: 'holds', title: 'Slip a line in', how: 'A payment that nobody made goes in as line 5.',
    run: w => look(w, forge(w, e => { e.splice(4, 0, { ...copy(e[3]), what: { who: 'Kabir', did: 'put in', rupees: 1200 } }); })) },
  { id: 'swap', expect: 'holds', title: 'Swap two lines', how: 'Same words, different order.', run: w => look(w, forge(w, e => { [e[1], e[4]] = [e[4], e[1]]; })) },
  { id: 'date', expect: 'holds', title: 'Move a date', how: 'Line 5 now happened a year earlier.', run: w => look(w, forge(w, e => { e[4].at = e[4].at.replace(/^\d{4}/, y => y - 1); })) },
  { id: 'key', expect: 'holds', title: 'Sign it with your own key', how: 'A whole new record, honestly signed, by the wrong person.',
    run: w => { const f = w.U.record('goa-trip'); for (const l of kitty) f.add({ ...l, rupees: l.did === 'owes Meera' ? 0 : l.rupees }); return look(w, f.save()); } },
  { id: 'hole', expect: 'holds', title: 'Blank a line and say nothing', how: 'Owners may blank a line, but another line must say so.',
    run: w => { const f = copy(w.before); f.entries[4] = { mark: f.entries[4].mark, blank: true }; return look(w, f); } },
  { id: 'twice', expect: 'holds', title: 'Write one name twice', how: 'The file says 120, then 1,200. Many programs show only one of them.',
    run: w => { const t = JSON.stringify(w.before).replace('"rupees":1200', '"rupees":120,"rupees":1200'), f = copy(w.before); f.entries[4].what.rupees = 120; return caught(w, f, () => { const r = w.U.check(t, { key: w.key }); if (!r.ok) throw Error(r.say); }); } },
  { id: 'inner', expect: 'holds', title: 'Pass a branch off as a line', how: 'Two real lines are glued into one code from inside the tree.',
    run: w => { const { Tree, leaf, from64, to64 } = w.U.inside, t = new Tree(), f = copy(w.before); f.entries.forEach(e => t.add(leaf(from64(e.mark)))); f.entries = [0, 1, 2, 3].map(i => ({ mark: to64(t.levels[1][i]), blank: true })); f.seals = f.seals.slice(-1); return look(w, f); } },
  { id: 'receipt', expect: 'holds', title: 'Fake a receipt', how: 'A real receipt for line 5, with the amount changed.',
    run: w => { const r = w.rec.receipt(5); r.entry.what.rupees = 120; r.entry = remark(w.U, r.entry); const c = w.U.checkReceipt(r, { key: w.key }); return { beaten: c.ok, saw: c.say, before: w.before, after: forge(w, e => { e[4].what.rupees = 120; }) }; } },
  { id: 'guess', expect: 'holds', title: 'Guess what was blanked', how: 'Line 5 is blank. Try every amount from 0 to 5,000 against its code.',
    run: w => {
      w.rec.blank(5, 'Meera asked'); const f = w.rec.save(), code = f.entries[4].mark; let hit = null;
      for (let n = 0; n <= 5000 && hit === null; n++) { const { at } = w.before.entries[4]; if (remark(w.U, { at, salt: '', what: { ...kitty[4], rupees: n } }).mark === code) hit = n; }
      return { beaten: hit !== null, saw: hit === null ? '5,001 guesses, no match. A random number was mixed in, and it went with the words.' : `It was ${hit}.`, before: w.before, after: f };
    } },
  { id: 'owner', expect: 'holds', title: 'The owner rewrites it', how: 'With the real secret key. But Meera kept a seal.',
    run: w => look(w, rewrite(w, l => { l[4].rupees = 120; }).save(), { seals: [w.kept] }) },
  { id: 'sign', expect: 'holds', title: 'Ask Meera to sign the new version', how: 'Her phone remembers the last seal it saw.',
    run: w => { const n = rewrite(w, l => { l[4].rupees = 120; l.push({ who: 'Asha', did: 'paid lunch', rupees: 640 }); }); return caught(w, n.save(), () => w.meera.sign(n.handOver(rewrite(w, l => l).seal()))); } },
  { id: 'two', expect: 'holds', title: 'Tell two people two stories', how: 'Meera and Kabir each get a different record, both properly signed.',
    run: w => { const n = rewrite(w, l => { l[4].rupees = 2400; }), c = w.U.compare(w.kept, n.seal(), { key: w.key }); return { beaten: c.verdict !== 'two-stories', saw: c.say, before: w.before, after: n.save() }; } },

  { id: 'alone', expect: 'through', title: 'The owner rewrites it and nobody was watching', how: 'The real secret key, and no seal in anyone else’s hands.',
    instead: 'Give a seal to someone who’d object. It’s about 160 characters, so a chat message will do.', run: w => look(w, rewrite(w, l => { l[4].rupees = 120; }).save()) },
  { id: 'lie', expect: 'through', title: 'Lie from the start', how: 'Kabir borrows 1,200 and writes down 120.',
    instead: 'Let both people see a line before it goes in. A record keeps what was written, true or not.', run: w => { const n = w.U.record('goa-trip'); kitty.forEach((l, i) => n.add(i === 4 ? { ...l, rupees: 120 } : copy(l))); return { ...look(w, n.save()), ...(r => ({ beaten: r.ok, saw: r.say }))(w.U.check(n.save(), { key: n.key })) }; } },
  { id: 'quiet', expect: 'through', title: 'Never write it down', how: 'The loan is simply left out.',
    instead: 'Give a receipt for every line. Then a missing receipt means a missing line.', run: w => { const n = w.U.record('goa-trip'); kitty.forEach((l, i) => i === 4 || n.add(copy(l))); const f = n.save(), r = w.U.check(f, { key: n.key }); return { beaten: r.ok, saw: r.say, before: w.before, after: f }; } },
  { id: 'old', expect: 'through', title: 'Hand in last week’s copy', how: 'The first four lines, with their own real seal. The rest is missing.',
    instead: 'Check with the newest seal you kept, or ask a witness when they last signed.', run: w => { const f = copy(w.before); f.entries.length = 4; f.seals.length = 4; return look(w, f); } },
  { id: 'thief', expect: 'through', title: 'Steal the secret key', how: 'A thief adds line 9, and it counts as the owner’s.',
    instead: 'Keep the secret on a server or in a password manager, never in the page. Seals others hold still protect the old lines.', run: w => { const t = w.U.record({ saved: w.before, secret: w.rec.secret }); t.add({ who: 'Asha', did: 'owes Kabir', rupees: 9000 }); return look(w, t.save(), { seals: [w.kept] }); } },
  { id: 'friends', expect: 'through', title: 'The owner and the witness team up', how: 'Both sign a brand new history.',
    instead: 'Use witnesses who don’t like each other. Every honest one has to be fooled.', run: w => { const n = rewrite(w, l => { l[4].rupees = 120; }), m = w.U.witness({ name: 'meera', key: w.key, secret: w.meera.secret }); n.keep(m.sign(n.handOver())); return look(w, n.save(), { witnesses: [w.meera.key] }); } },
  { id: 'clock', expect: 'through', title: 'Set the clock back', how: 'A line written today says 2019, because the device said so.',
    instead: 'Trust the order of lines, not their dates. A witness’s signature carries the witness’s own clock.', run: w => {
      const Real = Date; let n; try { globalThis.Date = class extends Real { constructor(...a) { super(...(a.length ? a : ['2019-03-01T09:00:00Z'])); } }; n = w.U.record('goa-trip'); kitty.forEach(l => n.add(copy(l))); } finally { globalThis.Date = Real; }
      const f = n.save(), r = w.U.check(f, { key: n.key }); return { beaten: r.ok && f.entries[0].at.startsWith('2019'), saw: `${r.say.split('.')[0]}. Line 1 says ${f.entries[0].at.slice(0, 10)}.`, before: w.before, after: f }; } },
  { id: 'burn', expect: 'through', title: 'Delete the whole thing', how: 'No file, no history.',
    instead: 'Keep copies in more than one place. A seal proves a record existed, but can’t bring it back.', run: w => { let saw; try { w.U.check('', { key: w.key }); saw = ''; } catch (e) { saw = e.message; } const size = w.U.inside.readSeal(w.kept).size; return { beaten: !!saw, saw: `The seal says there were ${size} lines. Nobody can say what they were.`, before: w.before, after: { entries: [] } }; } },
  { id: 'checker', expect: 'through', title: 'Break the checker instead', how: 'The page that checks is the owner’s page, and it always says yes.',
    instead: 'Check with your own copy of the file, on your own device.', run: w => { const f = forge(w, e => { e[4].what.rupees = 120; }), page = { ...w.U, check: () => ({ ok: true, say: '8 lines, nothing changed.' }) }, r = page.check(f, { key: w.key }); return { beaten: r.ok && !w.U.check(f, { key: w.key }).ok, saw: `Their page: “${r.say}” Your own copy: “${w.U.check(f, { key: w.key }).say}”`, before: w.before, after: f }; } },
  { id: 'tabs', expect: 'through', title: 'Raise a false alarm', how: 'One honest owner, two open tabs, a line added in each.',
    instead: 'Let one place do the writing, like your server. Two writers look just like a cheat.', run: w => { const a = w.U.record({ saved: w.before, secret: w.rec.secret }), b = w.U.record({ saved: w.before, secret: w.rec.secret }); a.add('Lunch, 640'); b.add('Petrol, 300'); const r = w.U.check(b.save(), { key: w.key, seals: [a.seal()] }); return { beaten: !r.ok && r.by === 'key-holder', saw: r.say, before: a.save(), after: b.save() }; } },
];

export function attempt(a, U) {
  try { const r = a.run(world(U)); return { ...r, right: r.beaten === (a.expect === 'through') }; } catch (e) { return { right: false, saw: `It stopped: ${e.message}` }; }
}
