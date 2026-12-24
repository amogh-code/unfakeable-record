const $ = q => document.querySelector(q), code = $('#code'), out = $('#out');
const first = `const record = Unfakeable.record('goa-trip');
record.add({ who: 'Asha', paid: 5400 });
record.add({ who: 'Kabir', owes: 1200 });
record.add({ who: 'Meera', paid: 1850 });

// a friend keeps this
const half = record.seal();

// later, somebody changes line 2
const saved = record.save();
saved.entries[1].what.owes = 120;

return Unfakeable.check(saved, {
  key: record.key,
  seals: [half]
});`;
code.value = first;
$('#reset').addEventListener('click', () => { code.value = first; out.textContent = 'Press Run.'; });
$('#run').disabled = false;
$('#run').addEventListener('click', async () => {
  out.textContent = '';
  try {
    const AsyncFunction = (async () => {}).constructor, v = await new AsyncFunction('Unfakeable', code.value)(window.Unfakeable);
    out.textContent = v === undefined ? 'It ran. Add “return” before the thing you want to see.' : typeof v === 'string' ? v : JSON.stringify(v, null, 2);
  } catch (e) { out.textContent = `${e.code ? `${e.code}: ` : ''}${e.message}`; }
});
code.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) $('#run').click(); });
$('#copy').addEventListener('click', async e => {
  const b = e.currentTarget; try { await navigator.clipboard.writeText($('#paste').textContent); b.textContent = 'Copied'; } catch { getSelection().selectAllChildren($('#paste')); b.textContent = 'Selected. Copy it now'; }
  setTimeout(() => { b.textContent = 'Copy'; }, 1800);
});
