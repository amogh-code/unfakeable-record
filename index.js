import { Stick, codes } from './stick.js';
const U = window.Unfakeable, $ = q => document.querySelector(q);
const past = [[1215, 'Magna Carta is sealed'], [1834, 'London’s Parliament burns'], [1893, 'Women vote in New Zealand'], [1947, 'India is free'], [1969, 'People walk on the Moon'], [1989, 'The Berlin Wall falls']];
const NOW = new Date().getFullYear(), years = past.map(p => p[0]);

// The real thing: a record with a seal after every line, and all six seals in a friend's hands.
const rec = U.record('history'); past.forEach(([year, what]) => { rec.add({ year, what }); rec.seal(); });
const first = rec.save(), theirs = codes(U, first), stick = new Stick($('#stick'), { rows: 6, seed: 11, width: .52 });
stick.set(theirs, theirs, { still: true });

const sub = $('#sub'), start = sub.textContent, items = [];
past.forEach(([year, what], i) => {
  const li = document.createElement('li'), b = document.createElement('button'), n = document.createElement('span'), t = document.createElement('span');
  b.className = 'year' + (i === 4 ? ' hint' : ''); b.setAttribute('role', 'spinbutton'); b.setAttribute('aria-label', what); n.textContent = year; t.textContent = what; b.append(n); li.append(b, t); $('#past').append(li); items.push({ li, b, n });
  let from = null, moved = false;
  b.addEventListener('pointerdown', e => { from = { x: e.clientX, y: e.clientY, v: years[i] }; moved = false; b.setPointerCapture(e.pointerId); });
  b.addEventListener('pointermove', e => {
    if (!from) return; const d = (e.clientX - from.x) - (e.clientY - from.y); if (Math.abs(d) > 5) moved = true; if (!moved) return;
    set(i, from.v + Math.round(d / 7)); n.style.setProperty('--dy', `${Math.max(-9, Math.min(9, (d % 7) - 3))}px`);
  });
  const done = () => { from = null; const dy = parseFloat(n.style.getPropertyValue('--dy')) || 0; if (window.Amogh && dy) window.Amogh.spring({ from: dy, to: 0, onUpdate: v => n.style.setProperty('--dy', `${v}px`) }); else n.style.removeProperty('--dy'); };
  b.addEventListener('pointerup', done); b.addEventListener('pointercancel', done);
  b.addEventListener('click', () => { if (moved) { moved = false; return; } set(i, years[i] + 1); });
  b.addEventListener('keydown', e => { const k = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[e.key]; if (k) { e.preventDefault(); set(i, years[i] + k); } });
});
function set(i, v) { v = Math.max(1, Math.min(NOW, v)); if (v === years[i]) return; years[i] = v; items[i].b.classList.remove('hint'); show(); }
function show() {
  // The best forgery there is: the owner, with the secret key, writes a new record from the first line.
  const same = years.every((y, i) => y === past[i][0]), fake = same ? null : U.record({ secret: rec.secret });
  if (fake) past.forEach(([, what], i) => fake.add({ year: years[i], what }));
  const file = fake ? retime(fake.save()) : first, report = U.check(file, { key: rec.key, seals: first.seals });
  const p = report.problems.find(p => p.from), at = p ? p.from : 0;
  items.forEach(({ li, b, n }, i) => { n.textContent = years[i]; b.setAttribute('aria-valuenow', years[i]); li.classList.toggle('off', years[i] !== past[i][0]); });
  stick.set(codes(U, file), theirs); $('#back').hidden = same;
  sub.textContent = same ? 'Both halves fit. Nothing changed.' : `Caught at line ${at}. From there down, the halves don’t fit.`;
}
// Lines the visitor did not touch keep their real time and salt, so only the change shows.
function retime(f) {
  const e = first.entries.map((x, i) => { if (years[i] === past[i][0]) return x; const { mark, ...b } = { ...x, what: { year: years[i], what: past[i][1] } }; return { ...b, mark: U.inside.to64(U.inside.sha256(new TextEncoder().encode(U.inside.canonical(b)))) }; });
  const t = new U.inside.Tree(); e.forEach(x => t.add(U.inside.leaf(U.inside.from64(x.mark))));
  return { ...f, entries: e, seals: [U.inside.sealWith(rec.secret, e.length, t.root())] };
}
$('#back').addEventListener('click', () => { past.forEach((p, i) => { years[i] = p[0]; }); show(); $('.year').focus({ preventScroll: true }); });
show(); sub.textContent = start;

// The long stick: pull the halves apart, let go.
const demo = U.record('long'); for (let i = 0; i < 9; i++) demo.add(i);
const all = codes(U, demo.save()), el = $('#long'), long = new Stick(el, { rows: 9, seed: 23, lying: true, width: .5, ends: 1.4 }); long.set(all, all, { still: true });
let y0 = null;
el.addEventListener('pointerdown', e => { y0 = [e.clientX, e.clientY]; long.grab(true); el.setPointerCapture(e.pointerId); });
el.addEventListener('pointermove', e => { if (y0) long.pulled(Math.hypot(e.clientX - y0[0], e.clientY - y0[1]) / 140); });
const drop = () => { y0 = null; long.grab(false); }; el.addEventListener('pointerup', drop); el.addEventListener('pointercancel', drop);
el.addEventListener('keydown', e => { if (/Arrow|Enter| /.test(e.key)) { e.preventDefault(); long.pulled(.9); setTimeout(() => long.wake(), 60); } });
new IntersectionObserver((e, io) => { if (e[0].isIntersecting) { io.disconnect(); setTimeout(() => { if (!matchMedia('(prefers-reduced-motion: reduce)').matches) long.pulled(.8); }, 350); } }, { threshold: .7 }).observe(el);

// The guess.
const log = fetch('golog.json').then(r => r.json()).catch(() => null);
$('#picks').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b || !$('#told').hidden) return;
  document.querySelectorAll('#picks button').forEach(x => x.classList.add('right' in x.dataset ? 'right' : 'wrong'));
  const g = await log; if (g) { $('#real').textContent = g.now; $('#count').textContent = U.inside.readSeal(g.now).size.toLocaleString('en'); } else { $('#real').hidden = true; $('#count').textContent = '74 million'; }
  $('#told').hidden = false; $('#told').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
});
