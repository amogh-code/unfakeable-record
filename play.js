import { Stick, codes } from './stick.js';
import { kitty, remark } from './attacks.mjs';
const U = window.Unfakeable, I = U.inside, $ = q => document.querySelector(q), copy = v => JSON.parse(JSON.stringify(v)), money = n => n.toLocaleString('en-IN');

/* ---------- the game ---------- */
const rec = U.record('goa-trip'); kitty.forEach(l => { rec.add(copy(l)); rec.seal(); });
const real = rec.save(), whole = codes(U, real);
let round = 0, held = 6, lines, on = 4, handed = false;
const briefs = [
  ['You are Kabir.', 'You owe Meera 1,200 rupees. You got into the file, but you don’t have its secret key. Change what you like.', ''],
  ['You keep the books.', 'Now you have the secret key, so everything you write gets a real signature. Nobody else holds a half.', ''],
  ['Meera kept a half.', 'You still have the secret key. She has had half the stick since line 6. Some lines can still be changed. Which?', 'Meera’s half'],
];
const stick = new Stick($('#stick'), { rows: 8, seed: 5, width: .5 }), list = $('#kitty');

function file() { // the best forgery this player can make
  const f = copy(real), touched = !lines.every((e, i) => e.mark === real.entries[i]?.mark) || lines.length !== real.entries.length;
  f.entries = copy(lines); if (!touched) return f;
  if (round === 0) f.seals = f.seals.filter(s => I.readSeal(s).size <= lines.length);
  else { const t = new I.Tree(); f.seals = f.entries.map((e, i) => { t.add(I.leaf(I.from64(e.mark))); return I.sealWith(rec.secret, i + 1, t.root()); }); }
  return f;
}
const changed = () => lines.length !== real.entries.length || lines.some((e, i) => e.mark !== real.entries[i].mark);
function rows() {
  list.replaceChildren(...lines.map((e, i) => {
    const li = document.createElement('li'), known = real.entries.some(r => r.mark === e.mark); li.className = (i === on ? 'on ' : '') + (known && real.entries[i]?.mark === e.mark ? '' : 'off');
    li.innerHTML = '<span class="n"></span><span class="t"></span><label class="money">₹<input inputmode="numeric" maxlength="6"></label>';
    li.children[0].textContent = i + 1; li.children[1].textContent = `${e.what.who} ${e.what.did}`; const input = li.querySelector('input'); show(input, e.what.rupees); input.setAttribute('aria-label', `Line ${i + 1}, rupees`);
    li.addEventListener('click', () => pick(i)); input.addEventListener('focus', () => pick(i)); wire(input, i, li); return li;
  }));
  const none = !lines.length; document.querySelectorAll('#tool .cut').forEach(b => { b.disabled = b.dataset.do === 'in' ? lines.length >= 8 : none || (b.dataset.do === 'up' && on === 0); });
  $('[data-do=undo]').hidden = !changed(); $('#hand').disabled = false;
}
const show = (input, n) => { input.value = money(n); size(input); }, size = input => { input.style.width = `calc(${Math.max(2, input.value.length)} * .5em + 14px)`; };
function pick(i) { on = i; [...list.children].forEach((li, k) => li.classList.toggle('on', k === i)); document.querySelector('[data-do=up]').disabled = i === 0; }
function wire(input, i, li) { // type it, drag it up and down, or use the arrow keys
  let from = null;
  const put = n => { n = Math.max(0, Math.min(99999, Math.round(n) || 0)); const w = { ...lines[i].what, rupees: n }, r = real.entries.find(x => x.salt === lines[i].salt); lines[i] = r && r.what.rupees === n ? copy(r) : remark(U, { ...lines[i], what: w }); li.classList.toggle('off', real.entries[i]?.mark !== lines[i].mark); touch(); return n; };
  input.addEventListener('input', () => { put(+input.value.replace(/\D/g, '')); size(input); });
  input.addEventListener('blur', () => { show(input, lines[i].what.rupees); });
  input.addEventListener('keydown', e => { const d = { ArrowUp: 50, ArrowDown: -50 }[e.key]; if (d) { e.preventDefault(); show(input, put(lines[i].what.rupees + d)); } if (e.key === 'Enter') $('#hand').click(); });
  input.addEventListener('pointerdown', e => { from = { y: e.clientY, v: lines[i].what.rupees, moved: false }; input.setPointerCapture(e.pointerId); });
  input.addEventListener('pointermove', e => { if (!from) return; const d = from.y - e.clientY; if (Math.abs(d) > 6 && !from.moved) { from.moved = true; pick(i); input.blur(); } if (from.moved) { e.preventDefault(); show(input, put(from.v + Math.round(d / 4) * 50)); } });
  const up = () => { if (from?.moved) { input.blur(); getSelection()?.removeAllRanges(); } from = null; }; input.addEventListener('pointerup', up); input.addEventListener('pointercancel', up);
}
function touch() { if (handed) { handed = false; brief(); } stick.set(codes(U, { entries: lines }), null); $('[data-do=undo]').hidden = !changed(); $('#whose').style.opacity = 0; }
function say(head, a, b = '', tone = '') { $('#head').textContent = head; $('#head').className = tone; $('#say').textContent = a; $('#why').textContent = b; }
function brief() { const b = briefs[round]; say(b[0], round === 2 && held === 8 ? 'Her new half reaches line 8. Is there anything left to change?' : b[1]); $('#next').hidden = true; $('#hand').hidden = false; $('#hand').textContent = 'Hand it in'; }
$('#tool').addEventListener('click', e => {
  const what = e.target.closest('button')?.dataset.do; if (!what) return;
  if (what === 'out') { lines.splice(on, 1); on = Math.max(0, Math.min(on, lines.length - 1)); }
  if (what === 'up') { [lines[on - 1], lines[on]] = [lines[on], lines[on - 1]]; on--; }
  if (what === 'in') { const at = lines[on]?.at ?? new Date().toISOString(); lines.splice(on + 1, 0, remark(U, { at, salt: I.to64(crypto.getRandomValues(new Uint8Array(16))), what: { who: 'Kabir', did: 'put in', rupees: 1200 } })); on = Math.min(on + 1, lines.length - 1); }
  if (what === 'undo') { lines = copy(real.entries); on = 4; }
  rows(); touch();
});
$('#hand').addEventListener('click', () => {
  const f = file(), r = U.check(f, { key: rec.key, seals: round === 2 ? real.seals.slice(0, held) : [] }), mine = codes(U, f); handed = true; $('#hand').hidden = true;
  stick.set(mine, round === 1 ? null : whole.slice(0, round === 2 ? held : r.ok ? mine.length : 8)); $('#whose').textContent = ['Signed half', '', 'Meera’s half'][round]; $('#whose').style.opacity = 1;
  const more = (text, go) => { const b = $('#next'); b.hidden = false; b.className = 'go'; b.textContent = text; b.onclick = go; };
  if (!changed()) { say('Nothing changed.', 'Both halves fit, because you left it alone. Change something first.'); $('#next').hidden = true; $('#hand').hidden = false; $('#hand').textContent = 'Hand it in anyway'; return; }
  const words = r.say.replace(/ The secret key signed.*$/, '');
  if (round === 0) r.ok ? say('You got away with it.', 'You cut the end off, and a shorter copy carries its own real seal.', 'Meera needed a newer half.', 'no') : say('Caught.', words, 'You tidied up every code in the file. You just can’t sign it.', '');
  if (round === 1) say('You got away with it.', 'Your signature is real, and nobody can show it was ever different.', 'A record only you hold is just a promise.', 'no');
  if (round === 2) r.ok ? say('You got away with it.', `Meera’s half stops at line ${held}. After that, it was still only your word.`, '', 'no') : say('Caught.', words, held === 8 ? 'Her half is up to date, so there’s nothing left to change.' : 'You signed both versions, so now she can prove it was you.', '');
  if (round < 2) more(round ? 'Give Meera a half' : 'Now be the owner', () => begin(round + 1)); else if (r.ok) more('Give Meera a new half', () => { held = 8; begin(2, true); }); else if (held === 8) more('Keep your own', () => $('#own').scrollIntoView({ behavior: 'smooth' })); else more('Try another line', () => begin(2));
  if (innerWidth <= 1000) $('.top').scrollIntoView({ behavior: 'smooth' });
});
function begin(n, same, first) {
  if (n !== 2 || (!same && round !== 2)) held = 6; round = n; lines = copy(real.entries); on = n === 2 ? 5 : 4; handed = false;
  document.querySelectorAll('#rounds button').forEach((b, i) => { b.disabled = false; b.setAttribute('aria-pressed', i === n); });
  rows(); brief(); $('#whose').style.opacity = 0; stick.set(whole, null);
  if (n === 2) { stick.set(whole, whole.slice(0, held)); $('#whose').textContent = 'Meera’s half'; $('#whose').style.opacity = 1; }
  if (innerWidth <= 1000 && !first) $('.top').scrollIntoView({ behavior: 'smooth' });
}
document.querySelectorAll('#rounds button').forEach((b, i) => b.addEventListener('click', () => begin(i)));
begin(Math.max(0, Math.min(2, (+location.hash.slice(1) || 1) - 1)), false, true);
addEventListener('hashchange', () => { const n = +location.hash.slice(1); if (n >= 1 && n <= 3) begin(n - 1); });

/* ---------- your own ---------- */
const KEEP = 'unfakeable-own'; let own = null, book = null;
const store = v => { try { v ? localStorage.setItem(KEEP, v) : localStorage.removeItem(KEEP); return true; } catch { return false; } };
try { const s = JSON.parse(localStorage.getItem(KEEP)); if (s) own = U.record(s); } catch (e) { $('#note').textContent = e.code === 'changed' ? 'The record in this browser was changed outside this page, so it wasn’t opened. Start over to make a new one.' : ''; $('#wipe').hidden = false; }
function shelf() {
  const all = own ? own.lines : [], shown = all.slice(-10);
  $('#book').hidden = !all.length; $('#copy').disabled = $('#save').disabled = !all.length; if (own) $('#wipe').hidden = false;
  $('#lines').replaceChildren(...shown.map(l => {
    const li = document.createElement('li'), t = document.createElement('span'); li.append(t);
    if (l.blank) { li.className = 'blank'; t.textContent = `${l.line}. Blank`; } else if (l.note) { li.className = 'blank'; t.textContent = `${l.line}. Line ${l.note.blanked} was blanked`; }
    else { t.textContent = `${l.line}. ${l.what}`; t.title = l.what; const b = document.createElement('button'); b.className = 'plain'; b.textContent = 'Blank it'; b.setAttribute('aria-label', `Blank line ${l.line}`); b.onclick = () => { own.blank(l.line); keep(); }; li.append(b); }
    return li;
  }));
  if (!all.length) return; const c = $('#mine'); c.style.height = `${shown.length * 56}px`;
  const k = codes(U, own.save()).slice(-10); if (!book || book.rows !== shown.length) { book = new Stick(c, { rows: shown.length, seed: 31, width: .6, ends: .01 }); book.fit(); } book.set(k, k, { still: true });
}
function keep() { const ok = store(JSON.stringify({ saved: own.save(), secret: own.secret })); $('#note').textContent = ok ? 'It stays in this browser, with its secret key. Nothing is sent anywhere.' : 'This browser won’t save it. Download it before you leave.'; shelf(); }
$('#write').addEventListener('submit', e => { e.preventDefault(); const v = $('#line').value.trim(); if (!v) return $('#line').focus(); try { own ??= U.record('my-record'); own.add(v); own.seal(); keep(); $('#line').value = ''; } catch (x) { $('#note').textContent = x.message; } });
const flash = (b, text) => { const was = b.dataset.was ??= b.textContent; b.textContent = text; clearTimeout(b.t); b.t = setTimeout(() => { b.textContent = was; }, 1800); };
const message = () => `${own.key}\n\n${own.seal()}`;
$('#copy').addEventListener('click', async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(message()); flash(b, 'Copied. Send it to them'); } catch { $('#half').value = message(); $('#half').focus(); $('#half').select(); $('#note').textContent = 'This browser won’t copy, so it’s in the box under “Check one”. Copy it from there.'; } });
$('#save').addEventListener('click', e => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(own.save(), null, 1)], { type: 'application/json' })); a.download = 'my-record.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); flash(e.currentTarget, 'Downloaded'); });
let sure = false;
$('#wipe').addEventListener('click', e => { if (!sure) { sure = true; flash(e.currentTarget, 'Really delete it?'); setTimeout(() => { sure = false; }, 1800); return; } sure = false; own = null; store(null); $('#note').textContent = 'Deleted. It stays in this browser, and nothing is sent anywhere.'; shelf(); $('#wipe').hidden = true; });
shelf();

let picked = null; const ready = () => { $('#look').disabled = !(picked && $('#half').value.trim()); };
async function take(f) { if (!f) return; if (f.size > 5e7) { $('#picked').textContent = 'That file is over 50 MB, too big to check here.'; return; } picked = await f.text(); $('#picked').textContent = f.name; $('#verdict').textContent = ''; ready(); }
$('#file').addEventListener('change', e => take(e.target.files[0])); $('#half').addEventListener('input', ready);
const drop = $('#drop'); for (const n of ['dragover', 'dragleave', 'drop']) drop.addEventListener(n, e => { e.preventDefault(); drop.classList.toggle('over', n === 'dragover'); if (n === 'drop') take(e.dataTransfer.files[0]); });
$('#look').addEventListener('click', () => {
  const v = $('#verdict'), b = document.createElement('b'); let text;
  try { const h = $('#half').value.trim(), i = h.search(/\n\s*\n/), r = U.check(picked, { key: h.slice(0, i < 0 ? h.length : i).trim(), seals: i < 0 ? [] : [h.slice(i).trim()] }); b.textContent = r.ok ? 'It fits.' : 'It doesn’t fit.'; text = r.say; }
  catch (e) { b.textContent = 'Can’t check it.'; text = e.code === 'key' ? 'The half should start with a key, like my-record+1a2b3c4d+AQ… Paste the whole message.' : e.message; }
  v.replaceChildren(b, text);
});
