// Phone landscape, a side sheet over the context bar: the plane's controls measure only a bar that shows. The steps view on example 1, the
// colour key unfolded, the Hyperbolic tool picked so the tall construction bar opens. With the Display sheet open the bar is out of sight
// under it (.under): the unfolded colour key (clearContextBar: its --lg-drop, max-height and compact drawing) stands as it does with the
// sheet open and no bar at all (the tool put away), not moved or cut for a bar nobody sees. With the sheet closed and the bar shown
// (control), the key is moved or cut for it, so the scene is one the bar matters in. At 568 × 320 and 600 × 320, in en, ru and it, light;
// dark at 568 × 320 in en. At 568 × 320 the window then widens to 1280 × 800 with the tall bar open: the phone's bar, out of the layout
// there, neither moves nor cuts the desktop key. In the steps view (ci/suite_views.js). A command file for a CDP daemon (test/cdp_kit
// README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const SLACK = 0.5;     // layout rounding, px
const frames = () => ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
const read = () => ev(`(() => {
  const lg = document.getElementById('leftLegend'), b = lg.getBoundingClientRect(), bar = document.querySelector('.ph-ctx');
  return { open: !lg.classList.contains('collapsed'), t: b.top, b: b.bottom, h: b.height, drop: lg.style.getPropertyValue('--lg-drop') || '', maxH: lg.style.maxHeight || '', ovY: lg.style.overflowY || '',
    bar: bar ? { in: bar.classList.contains('in'), under: bar.classList.contains('under'), tall: bar.classList.contains('tall'), hidden: bar.hidden } : null, split: document.documentElement.classList.contains('ph-split') };
})()`);
// (the bar's slide ended: the key is placed again by where the bar stands once its transform has gone, the transitionend)
const BAR_STILL = `(() => { const b = document.querySelector('.ph-ctx'); return !b || b.hidden || getComputedStyle(b).transform === 'none'; })()`;
const sheet = async (open) => {
  await ev(open ? `Phone.open('display'); 1` : `Phone.close(); 1`);
  await settled({ max: 20000, until: open ? `document.documentElement.classList.contains('ph-split')` : `!document.documentElement.classList.contains('ph-split')` });
  await settled({ only: true, max: 10000, until: BAR_STILL });
  await frames(); await frames();
};
// (the key's place and cut: two reads stand the same when their box and their drop, height cap and overflow are the same)
const same = (a, b) => Math.abs(a.t - b.t) <= SLACK && Math.abs(a.h - b.h) <= SLACK && a.drop === b.drop && a.maxH === b.maxH && a.ovY === b.ovY;
for (const dark of [false, true]) for (const lang of ['en', 'ru', 'it']) for (const [w, h] of [[568, 320], [600, 320]]) {
  if (dark && (w !== 568 || lang !== 'en')) continue;
  const tag = `${lang}${dark ? ' dark' : ''} ${w}×${h}`;
  await view(w, h, dark, true);
  await go('about:blank');
  await go(`http://localhost:${PORT}/test.html?view=steps&lang=${lang}&ns=pcs${w}${lang}${dark ? 'd' : ''}${Date.now() % 100000}`);
  await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR && __cmwSteps().ready.ready' });
  await ev(`__cmwExample(1); 1`);
  await settled({ max: 60000, until: '__cmwSteps().ready.ready' });
  await settled({ only: true, max: 20000, until: `!document.querySelector('#toastHost .toast')` });
  // (the colour key unfolded, then the tool picked: the tall bar opens over the plane's foot)
  await ev(`document.getElementById('leftLegend').click(); 1`);
  await settled({ max: 10000, until: `!document.getElementById('leftLegend').classList.contains('collapsed')` });
  await settled({ max: 20000, until: `!!document.querySelector('#constructTools .tool[data-tool="hyper"]')` });
  await ev(`document.querySelector('#constructTools .tool[data-tool="hyper"]').click(); 1`);
  await settled({ only: true, max: 20000, until: `document.documentElement.classList.contains('ph-ctx-tall') && !!document.querySelector('.ph-ctx.in.tall')` });
  await settled({ only: true, max: 10000, until: BAR_STILL });
  await frames(); await frames();
  const a = info[tag + ' bar shown'] = await read();
  await sheet(true);
  const s = info[tag + ' bar under the sheet'] = await read();
  // (the tool put away with the sheet open: no bar at all)
  await sheet(false);
  await ev(`(() => { const b = [...document.querySelectorAll('.ph-ctx.in button')].find((e) => e.textContent.trim() === '×'); if (b) b.click(); return !!b; })()`);
  await settled({ only: true, max: 20000, until: `!document.documentElement.classList.contains('ph-ctx-tall') && !document.querySelector('.ph-ctx.in')` });
  await settled({ only: true, max: 10000, until: BAR_STILL });
  await sheet(true);
  const n = info[tag + ' no bar, sheet open'] = await read();
  ok(`${tag}: the colour key is unfolded in every read (control)`, a.open && s.open && n.open, { a: a.open, s: s.open, n: n.open });
  ok(`${tag}: with the bar shown, the key is moved or cut for it (control)`, !!a.drop || !!a.maxH || !!a.ovY, a);
  ok(`${tag}: with the Display sheet open, the bar is out of sight under it (control)`, !!s.bar && s.bar.in && s.bar.under && s.split, s.bar);
  ok(`${tag}: under the sheet, the key stands as with no bar: not moved or cut for a bar out of sight`, same(s, n), { underSheet: s, noBar: n });
  if (w !== 568) continue;
  // (the window widened to a desktop's with the tall bar open: the phone's bar, out of the layout there, cuts nothing of the key)
  await sheet(false);
  await ev(`document.querySelector('#constructTools .tool[data-tool="hyper"]').click(); 1`);
  await settled({ only: true, max: 20000, until: `document.documentElement.classList.contains('ph-ctx-tall') && !!document.querySelector('.ph-ctx.in.tall')` });
  await settled({ only: true, max: 10000, until: BAR_STILL });
  await view(1280, 800, dark, false);
  await settled({ only: true, max: 20000, until: `!document.documentElement.classList.contains('ph')` });
  await frames(); await frames();
  const d = info[tag + ' widened to 1280×800'] = await read();
  ok(`${tag}: widened to 1280 × 800, the colour key is still unfolded (control)`, d.open, d);
  ok(`${tag}: widened to 1280 × 800 with the bar open, the key is neither moved nor cut for the phone's bar`, d.h > 20 && !d.drop && !d.maxH && !d.ovY, d);
}
return { pass: fails.length === 0, fails: fails.slice(0, 60), info };
