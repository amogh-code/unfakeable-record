// node tools/pictures.mjs: plays the real pages and photographs them into shots/. Needs tools/serve.mjs, Chrome and cwebp or Python with Pillow.
import { chromium } from 'playwright-core'; import { execFileSync } from 'node:child_process'; import fs from 'node:fs';
const root = new URL('..', import.meta.url).pathname, b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
async function page(url, w, h, phone, scale = phone ? 2 : 1) { const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: !!phone, isMobile: !!phone, deviceScaleFactor: scale }), p = await c.newPage(); await p.goto('http://localhost:4180/' + url); await p.waitForTimeout(700); await p.addStyleTag({ content: '#amogh-signature,[id^=amogh]{visibility:hidden!important}' }); return p; }
const snap = async (p, name, clip) => { const f = `/tmp/${name}.png`; await p.screenshot({ path: f, clip }); execFileSync('python3', ['-I', '-c', `from PIL import Image;im=Image.open(${JSON.stringify(f)}).convert('RGB');im.thumbnail((1400,1400));im.save(${JSON.stringify(root + 'shots/' + name)},quality=84)`]); await p.context().close(); };
const change = (p, i, v) => p.evaluate(([i, v]) => { const x = document.querySelectorAll('.kitty input')[i]; x.value = v; x.dispatchEvent(new Event('input')); document.querySelectorAll('.kitty li')[i].click(); document.querySelector('#hand').click(); }, [i, v]);
for (const [n, i, v] of [[1, 4, '120'], [2, 4, '0'], [3, 2, '9999']]) for (const phone of [0, 1]) {
  const p = await page(`play.html#${n}`, phone ? 390 : 1200, phone ? 780 : 900, phone); await change(p, i, v); await p.waitForTimeout(1700);
  if (phone) { const y = await p.evaluate(() => document.querySelector('#out').getBoundingClientRect().top - 12); await snap(p, `${n}-p.webp`, { x: 0, y, width: 390, height: 520 }); } else await snap(p, `${n}.webp`, { x: 0, y: 0, width: 1200, height: 900 });
}
const year = (p, i, k) => p.evaluate(([i, k]) => document.querySelectorAll('.year')[i].dispatchEvent(new KeyboardEvent('keydown', { key: k })), [i, k]);
{ const p = await page('index.html', 1440, 900); await year(p, 4, 'PageUp'); await p.waitForTimeout(1600); await snap(p, 'start.jpg'); }
{ const p = await page('index.html', 1200, 630); await year(p, 2, 'PageUp'); await p.waitForTimeout(1600); await snap(p, 'share.jpg'); }
{ const p = await page('play.html#1', 1440, 900); await change(p, 4, '120'); await p.waitForTimeout(1600); await snap(p, 'thief.jpg'); }
{ const p = await page('play.html#3', 1440, 900); await p.waitForTimeout(1200); await snap(p, 'watched.jpg'); }
{ const p = await page('test.html', 1440, 900); await p.locator('#all').click(); await p.waitForFunction(() => /seconds/.test(document.querySelector('#status').textContent)); await p.locator('#one').scrollIntoViewIfNeeded(); await p.evaluate(() => scrollTo(0, document.querySelector('#one').offsetTop - 60)); await p.waitForTimeout(1500); await snap(p, 'caught.jpg'); }
{ const p = await page('test.html', 1440, 900); await p.locator('#go').click(); await p.evaluate(() => document.querySelector('.golog').scrollIntoView({ block: 'center' })); await p.waitForTimeout(900); await snap(p, 'golog.jpg'); }
await b.close(); console.log(fs.readdirSync(root + 'shots').join(' '));
