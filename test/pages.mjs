// node test/pages.mjs: every page at six sizes, and every toy by mouse, touch and keyboard.
// Needs tools/serve.mjs running and Chrome. SITE=https://... tests the live site instead.
import { chromium } from 'playwright-core';
const at = process.env.SITE || 'http://localhost:4180/';
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let bad = 0; const no = (...x) => { bad++; console.log('BAD', ...x); }, ok = (...x) => console.log('ok ', ...x);
const sizes = [[1440, 900], [1280, 680], [820, 1180, 1], [390, 844, 1], [360, 640, 1], [320, 568, 1]];
async function open(url, [w, h, touch], more = {}) {
  const c = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: !!touch, isMobile: !!touch, ...more }), p = await c.newPage(); p.wrong = [];
  p.on('pageerror', e => p.wrong.push(e.message.slice(0, 160))); p.on('console', m => m.type() === 'error' && p.wrong.push(m.text().slice(0, 160))); p.on('response', r => r.status() >= 400 && p.wrong.push(r.status() + ' ' + r.url()));
  await p.goto(at + url, { waitUntil: 'load' }); await p.waitForTimeout(500); return p;
}
const pages = ['index.html', 'play.html', 'test.html', 'use.html'];
await Promise.all(pages.map(async url => {
  for (const s of sizes) {
    const p = await open(url, s), name = `${url} ${s[0]}x${s[1]}`;
    const r = await p.evaluate(async ([w, touch]) => {
      const out = [];
      const wide = document.documentElement.scrollWidth; if (wide > w) out.push(`page is ${wide} wide`);
      for (const i of document.images) { i.loading = 'eager'; i.scrollIntoView(); try { await i.decode(); } catch { out.push('image ' + i.src); } }
      for (const el of document.querySelectorAll('a,button,input,textarea,summary')) {
        if (el.type === 'file' || el.closest('#amogh-signature') || !el.checkVisibility() || el.closest('details:not([open])') && el.tagName !== 'SUMMARY') continue;
        el.scrollIntoView({ block: 'center' }); const b = el.getBoundingClientRect(); if (!b.width) continue;
        const inside = el.closest('.steps,pre'); if (!inside && (b.right > w + 1 || b.left < -1)) out.push(`off the side: ${el.textContent.trim().slice(0, 30)}`);
        if (touch && b.height < 43.5) out.push(`small ${Math.round(b.height)}px: ${el.textContent.trim().slice(0, 30) || el.name}`);
        const hit = document.elementFromPoint(Math.min(w - 2, b.left + b.width / 2), b.top + b.height / 2);
        if (!el.disabled && hit && !el.contains(hit) && !hit.contains(el)) out.push(`covered: ${el.textContent.trim().slice(0, 30) || el.name} by ${hit.className || hit.tagName}`);
      }
      return out;
    }, [s[0], !!s[2]]);
    r.push(...p.wrong); r.length ? no(name, r) : ok(name); await p.context().close();
  }
}));


const mid = async (p, q, n = 0) => { const l = p.locator(q).nth(n); await l.scrollIntoViewIfNeeded(); const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
async function fingers(p, from, to) { // real touch events
  const c = await p.context().newCDPSession(p), pt = (x, y) => [{ x, y }];
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(...from) });
  for (let i = 1; i <= 12; i++) { await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(from[0] + (to[0] - from[0]) * i / 12, from[1] + (to[1] - from[1]) * i / 12) }); await p.waitForTimeout(16); }
  await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
async function mouse(p, from, to) { await p.mouse.move(...from); await p.mouse.down(); await p.mouse.move(...to, { steps: 12 }); await p.mouse.up(); }
const has = (p, q, t) => p.waitForFunction(([q, t]) => document.querySelector(q).textContent.includes(t), [q, t], { timeout: 9000 });
const type = async (p, i, v) => { const x = p.locator('.kitty input').nth(i); await x.click(); await x.fill(String(v)); };
const add = async (p, t) => { await p.locator('#line').fill(t); await p.locator('#line').press('Enter'); };
const cases = {
  async 'start: a year by mouse, put back, by keyboard'() {
    const p = await open('index.html', sizes[0]), a = await mid(p, '.year', 2); await mouse(p, a, [a[0], a[1] - 90]); await has(p, '#sub', 'line 3'); if (await p.locator('.year').nth(2).innerText() === '1893') return ['year did not move'];
    await p.locator('#back').click(); await has(p, '#sub', 'Both halves fit'); await p.locator('.year').nth(5).focus(); await p.keyboard.press('ArrowDown'); await has(p, '#sub', 'line 6'); await p.locator('.year').nth(0).click(); await has(p, '#sub', 'line 1'); return p.wrong;
  },
  async 'start: a year by finger'() { const p = await open('index.html', sizes[3]), a = await mid(p, '.year', 3), y = await p.evaluate(() => scrollY); await fingers(p, a, [a[0], a[1] + 80]); await has(p, '#sub', 'line 4'); return (await p.evaluate(() => scrollY)) === y ? p.wrong : ['the page scrolled away']; },
  async 'start: less motion'() { const p = await open('index.html', sizes[0], { reducedMotion: 'reduce' }); await p.locator('.year').nth(1).click(); await has(p, '#sub', 'line 2'); return p.wrong; },
  async 'start: pull the long stick, then guess'() { const p = await open('index.html', sizes[0]), a = await mid(p, '#long'); await mouse(p, a, [a[0], a[1] + 90]); await p.locator('#picks button').nth(0).click(); await p.locator('#told').waitFor(); await has(p, '#real', 'sum.golang.org'); return p.wrong; },
  async 'play: three rounds'() {
    const p = await open('play.html', sizes[0]); await p.locator('#hand').click(); await has(p, '#head', 'Nothing changed'); await type(p, 4, 120); await p.locator('#hand').click(); await has(p, '#head', 'Caught'); await has(p, '#say', 'line 5'); await p.locator('#next').click();
    await has(p, '#head', 'You keep the books'); await type(p, 0, 9); await p.locator('#hand').click(); await has(p, '#head', 'got away'); await p.locator('#next').click();
    await type(p, 2, 1); await p.locator('#hand').click(); await has(p, '#head', 'Caught'); await has(p, '#say', 'line 3'); await p.locator('#next').click();
    await type(p, 6, 1); await p.locator('#hand').click(); await has(p, '#head', 'got away'); await p.locator('#next').click();
    await type(p, 6, 1); await p.locator('#hand').click(); await has(p, '#head', 'Caught'); await has(p, '#why', 'nothing left'); return p.wrong;
  },
  async 'play: take out, slip in, move, put back, cut the end'() {
    const p = await open('play.html', sizes[1]), hand = async t => { await p.locator('#hand').click(); await has(p, '#head', t); }, tool = t => p.locator(`[data-do=${t}]`).click();
    await tool('up'); await hand('Caught'); await tool('undo'); await tool('out'); await hand('Caught'); await tool('in'); await hand('Caught'); await tool('undo'); if (await p.locator('[data-do=undo]').isVisible()) return ['put back is still there'];
    await p.locator('.kitty li').nth(7).click(); await tool('out'); await hand('got away'); for (let i = 0; i < 7; i++) await tool('out'); if (await p.locator('.kitty li').count()) return ['lines left']; await tool('in'); await tool('undo'); return (await p.locator('.kitty li').count()) === 8 ? p.wrong : ['not all back'];
  },
  async 'play: an amount by finger, by mouse, by arrow'() {
    const p = await open('play.html', sizes[3]), v = () => p.locator('.kitty input').nth(4).inputValue(); await fingers(p, await mid(p, '.kitty input', 4), [300, 200]); const a = await v(); if (a === '1,200') return ['finger did nothing'];
    const q = await open('play.html', sizes[0]), m = await mid(q, '.kitty input', 4); await mouse(q, m, [m[0], m[1] + 60]); if (await q.locator('.kitty input').nth(4).inputValue() === '1,200') return ['mouse did nothing'];
    await q.locator('.kitty input').nth(5).focus(); await q.keyboard.press('ArrowUp'); if (await q.locator('.kitty input').nth(5).inputValue() !== '1,900') return ['arrow did nothing']; await q.keyboard.press('Enter'); await has(q, '#head', 'Caught'); return [...p.wrong, ...q.wrong];
  },
  async 'own: add, blank, reload, copy, download, check, spoil'() {
    const p = await open('play.html', sizes[0], { permissions: ['clipboard-read', 'clipboard-write'], acceptDownloads: true });
    await add(p, 'Lent Kabir the bike'); await add(p, '<img src=x onerror=alert(1)>'); await add(p, 'Paid 300'); await p.locator('#lines button').nth(2).click(); await has(p, '#lines', 'Line 3 was blanked');
    await p.reload(); await has(p, '#lines', 'Lent Kabir'); if (await p.locator('#lines li').count() !== 4) return ['reload lost lines'];
    await p.locator('#copy').click(); await has(p, '#copy', 'Copied'); const half = await p.evaluate(() => navigator.clipboard.readText()); const [d] = await Promise.all([p.waitForEvent('download'), p.locator('#save').click()]), text = (await import('node:fs')).readFileSync(await d.path(), 'utf8'); if (/PRIVATE/.test(text + half)) return ['the secret got out'];
    const check = async (t, h, want) => { await p.locator('#file').setInputFiles({ name: 'r.json', mimeType: 'application/json', buffer: Buffer.from(t) }); await p.locator('#half').fill(h); await p.locator('#look').click(); await has(p, '#verdict', want); };
    await check(text, half, 'It fits'); await check(text.replace('the bike', 'the car'), half, 'Line 1 was changed'); await check(text, half.split('\n')[0], 'It fits'); await check(text, 'hello', 'should start with a key'); await check(text.slice(0, 50), half, 'whole JSON');
    await p.locator('#wipe').click(); await p.locator('#wipe').click(); await has(p, '#note', 'Deleted'); await add(p, 'again'); await has(p, '#lines', 'again'); return p.wrong;
  },
  async 'own: a changed copy in the browser is not opened'() { const p = await open('play.html', sizes[0]); await add(p, 'one'); await p.evaluate(() => { localStorage.setItem('unfakeable-own', localStorage.getItem('unfakeable-own').replace('"one"', '"two"')); }); await p.reload(); await has(p, '#note', 'wasn’t opened'); return p.wrong; },
  async 'test: all 26, one alone, the real log'() { const p = await open('test.html', sizes[3]); await p.locator('#all').click(); await has(p, '#status', '16 caught, 10 got through'); await has(p, '#status', 'All as we said'); await p.locator('#owner button').click(); await has(p, '#owner', 'Caught'); await p.locator('#go').click(); await has(p, '#gout', 'Yes. Both seals'); await has(p, '#gout', 'Caught'); const t = await p.locator('#gout').innerText(); return /No\.|It passed/.test(t) ? [t] : p.wrong; },
  async 'use: run, edit, break, reset, and the paste box works'() {
    const p = await open('use.html', sizes[0]); await p.locator('#run').click(); await has(p, '#out', 'Line 2 was changed'); await p.locator('#code').fill('return ('); await p.locator('#run').click(); await p.waitForTimeout(100); if (!(await p.locator('#out').innerText())) return ['no message']; await p.locator('#code').fill('1'); await p.locator('#run').click(); await has(p, '#out', 'return'); await p.locator('#reset').click(); await p.locator('#run').click(); await has(p, '#out', 'Line 2');
    const page = (await p.locator('#paste').textContent()).replace('https://amogh-code.github.io/unfakeable-record/', at), q = await p.context().newPage(); await q.route('**/blank', r => r.fulfill({ contentType: 'text/html', body: `<body>${page}` })); await q.goto(at + 'blank'); await has(q, 'body', '1 line, nothing changed.'); return p.wrong;
  },
  async 'frames, with the processor slowed four times'() {
    const out = []; for (const [url, s] of [['index.html', sizes[0]], ['index.html', sizes[3]], ['play.html', sizes[3]]]) { const p = await open(url, s), c = await p.context().newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      out.push(url + ' ' + await p.evaluate(async () => { const y = document.querySelectorAll('.year'), k = document.querySelectorAll('.kitty input'); let n = 0, worst = 0, last = performance.now(); const t0 = last; let i = 0; const go = setInterval(() => { i++; if (y.length) y[2].dispatchEvent(new KeyboardEvent('keydown', { key: i % 2 ? 'ArrowUp' : 'ArrowDown' })); else { k[4].value = String(100 + i); k[4].dispatchEvent(new Event('input')); } }, 200); while (performance.now() - t0 < 3000) { await new Promise(requestAnimationFrame); const t = performance.now(); worst = Math.max(worst, t - last); last = t; n++; } clearInterval(go); return `${Math.round(n / 3)} a second, worst ${Math.round(worst)} ms`; })); }
    console.log('    ', out.join('\n      ')); return [];
  },
};
const only = process.argv[2]; for (const [name, fn] of Object.entries(cases)) if (!only || name.includes(only)) try { const r = await fn(); r.length ? no(name, r) : ok(name); } catch (e) { no(name, e.message.slice(0, 300)); }
await browser.close(); console.log(bad ? `${bad} bad` : 'All good.'); process.exit(bad ? 1 : 0);
