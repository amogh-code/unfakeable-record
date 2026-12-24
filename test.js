import { Stick, codes } from './stick.js';
import { attacks, attempt, remark } from './attacks.mjs';
const U = window.Unfakeable, I = U.inside, $ = q => document.querySelector(q), rows = new Map(), all = $('#all'), status = $('#status');
const demo = U.record('goa-trip'); for (let i = 0; i < 8; i++) demo.add(i); const bare = codes(U, demo.save());
attacks.forEach((a, i) => {
  const li = document.createElement('li'); li.id = a.id;
  li.innerHTML = '<canvas aria-hidden="true"></canvas><div class="txt"><h3></h3><p class="how"></p><p class="saw" aria-live="polite" hidden></p><p class="instead" hidden></p></div><div class="end"><span class="mark"></span><button class="plain">Run it</button></div>';
  li.querySelector('h3').textContent = a.title; li.querySelector('.how').textContent = a.how; const b = li.querySelector('button'); b.setAttribute('aria-label', `Run it: ${a.title}`); b.addEventListener('click', () => run(a));
  $(a.expect === 'holds' ? '#holds' : '#through').append(li); rows.set(a, { li, b, seed: 50 + i * 3 });
});
// Draw a stick only when its row comes near the screen.
const near = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { near.unobserve(e.target); drawn([...rows.values()].find(r => r.li === e.target)); } }), { rootMargin: '300px' });
function drawn(r) { if (!r.stick) { r.stick = new Stick(r.li.querySelector('canvas'), { rows: 9, seed: r.seed, lying: true, width: .5, ends: 1 }); r.stick.set(...(r.pic ?? [bare, bare]), { still: true }); } }
rows.forEach(r => near.observe(r.li));

function run(a) {
  const r = rows.get(a), o = attempt(a, U), q = s => r.li.querySelector(s);
  r.li.classList.add('done'); r.li.classList.toggle('wrong', !o.right);
  q('.mark').textContent = !o.right ? 'We were wrong' : a.expect === 'holds' ? 'Caught' : a.id === 'tabs' ? 'False alarm' : 'Got through';
  q('.saw').textContent = o.saw; q('.saw').hidden = false; if (a.instead) { q('.instead').textContent = a.instead; q('.instead').hidden = false; } r.b.textContent = 'Run it again';
  if (o.before) { const mine = codes(U, { entries: o.after.entries.map(e => e.blank ? e : remark(U, e)) }), was = codes(U, o.before); r.pic = [mine, a.expect === 'holds' || a.id === 'tabs' ? was : a.id === 'thief' ? was : mine.length ? mine : null]; r.stick?.set(...r.pic); }
  return o;
}
const frame = () => new Promise(r => setTimeout(r, 0));
all.addEventListener('click', async () => {
  all.disabled = true; const t = performance.now(); let caught = 0, through = 0, wrong = 0;
  for (const [i, a] of attacks.entries()) { status.textContent = `${i + 1} of ${attacks.length}: ${a.title}`; const o = run(a); if (!o.right) wrong++; else a.expect === 'holds' ? caught++ : through++; await frame(); }
  status.textContent = `${caught} caught, ${through} got through, in ${((performance.now() - t) / 1000).toFixed(1)} seconds.${wrong ? ` ${wrong} went differently than we said.` : ' All as we said.'}`; all.textContent = 'Run them again'; all.disabled = false;
});
all.disabled = false;

const n = x => x.toLocaleString('en'), get = f => fetch(f).then(r => { if (!r.ok) throw Error(r.status); return r.json(); });
get('results.json').then(r => {
  const cell = (big, text) => `<div><b>${big}</b><p>${text}</p></div>`;
  $('#nums').innerHTML = cell(n(r.letters.missed), `missed when one character of the file changed, ${n(r.letters.tried)} times`) + cell(n(r.forgeries.missed), `missed of ${n(r.forgeries.tried)} forgeries that tidied up after themselves`) + cell(n(r.owner.missed), `wrong answers in ${n(r.owner.tried)} rewrites by the owner, with one half held by a friend`) + cell(n(r.honest.alarms), `false alarms in ${n(r.honest.tried)} honest files, reordered and reformatted`);
  $('#ran').innerHTML = `Run on ${r.date} with <code>${r.command}</code>. ${n(r.speed.lines)} lines take ${r.speed.checkSeconds} seconds to check on a server. ${r.go.replace('unfakeable.js', '<code>unfakeable.js</code>')}`;
}).catch(() => { $('#nums').innerHTML = '<p>The saved results didn’t load. The attacks above still run.</p>'; });

const log = get('golog.json'); log.then(g => { $('#gout').textContent = `${g.text}\n${g.now}`; $('#go').disabled = false; }, () => { $('#gout').textContent = 'The saved piece of the log didn’t load. Reload the page to try again.'; });
$('#go').addEventListener('click', async () => {
  const g = await log, t = performance.now(), key = I.readOwnerKey(g.key), a = I.readSeal(g.old), b = I.readSeal(g.now), line = I.leaf(new TextEncoder().encode(g.text)), forged = I.leaf(new TextEncoder().encode(g.text.replace('g61', 'g62')));
  const signed = I.signedBy(a, key) && I.signedBy(b, key), path = g.path.map(p => I.from64(p)), inIt = I.checkPath(g.line, b.size, line, path, b.root), fake = I.checkPath(g.line, b.size, forged, path, b.root), grew = I.checkGrowth(a.size, b.size, g.growth.map(p => I.from64(p)), a.root, b.root), ms = performance.now() - t;
  $('#gout').textContent = [`${signed ? 'Yes' : 'No'}. Both seals are signed by Go.`, `${inIt ? 'Yes' : 'No'}. golang.org/x/text v0.3.0 is line ${n(g.line + 1)} of ${n(b.size)}, shown with ${g.path.length} codes.`, `${fake ? 'It passed' : 'Caught'}. The same line with one letter changed.`, `${grew ? 'Yes' : 'No'}. The first ${n(a.size)} lines are still the same, shown with ${g.growth.length} codes.`, `\nDone in ${Math.max(1, Math.round(ms))} thousandths of a second, without the other ${n(b.size - 1)} lines.`].join('\n'); $('#go').textContent = 'Check it again';
});
