// The Export figure dialog's wait line and the figure it waits to replace (#3355). The steps view's example 1, the dialog
// open with its figure made, then a rebuild (the text size changed):
// - with MathJax in, the first WAIT_MS of the rebuild keep the figure in view (dimmed by the build) and show no wait line:
//   an option's quick rebuild blanks nothing;
// - with MathJax set aside, the rebuild waits for it ("Preparing formulas…"), then fails after its 20 s: while the line
//   shows, the old figure and its caption are hidden (visibility, so a screen reader does not read the old figure's
//   description), the line's words meet neither, the loupe draws no lens over the hidden figure, and after the failure
//   the facts of the figure it did not replace are out of sight;
// - with MathJax back, a rebuild shows the new figure again.
// On the desk (1280 × 800) in en, ru and it; on the phone (360 × 640) in ru, where the line, wrapped, also fits whole inside
// the stage. A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const WAIT_MS = 400;   // the dialog's WAIT_SHOW_MS: how long a build runs before its line says "Typesetting…"
// (the wait line's words, by a Range over its text, and the old figure's and caption's boxes while they are visible, CSS px;
// hidden: their visibility)
const READ = `(() => { const r = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); };
  const w = document.querySelector('.xf-wait'), fig = document.querySelector('.xf-fig'), cap = document.querySelector('.xf-cap');
  let words = null;
  if (w && !w.hidden && w.firstChild) { const g = document.createRange(); g.selectNodeContents(w); const b = g.getBoundingClientRect(); words = [b.left, b.top, b.right, b.bottom].map(Math.round); }
  const shown = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  return { text: w && !w.hidden ? w.textContent : null, words, fig: shown(fig) ? r(fig) : null, cap: shown(cap) ? r(cap) : null, figHidden: !shown(fig), capHidden: !shown(cap),
    stage: r(document.querySelector('.xf-stage')), busy: document.querySelector('.xf-scroll').classList.contains('busy'), factsHidden: getComputedStyle(document.querySelector('.xf-facts')).visibility === 'hidden' }; })()`;
const meets = (a, b) => !!a && !!b && a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const inside = (a, b) => !!a && !!b && a[0] >= b[0] && a[2] <= b[2] && a[1] >= b[1] && a[3] <= b[3];
// (a rebuild: the text size changed, its start time kept; with frames, each animation frame of its first 3 s recorded)
const REBUILD = (frames) => `(() => { const t = document.getElementById('xfText'); t.value = t.value === '11' ? '12' : '11'; window.__xwT0 = performance.now(); t.dispatchEvent(new Event('change'));
  ${frames ? `window.__xwF = []; const step = () => { const w = document.querySelector('.xf-wait'), f = document.querySelector('.xf-fig'); const dt = performance.now() - __xwT0;
    __xwF.push({ dt: Math.round(dt), line: !w.hidden, figHidden: getComputedStyle(f).visibility === 'hidden', busy: document.querySelector('.xf-scroll').classList.contains('busy') }); if (dt < 3000) requestAnimationFrame(step); }; requestAnimationFrame(step);` : ''}
  return t.value; })()`;
for (const [lang, w, h, phone] of [['en', 1280, 800, false], ['ru', 1280, 800, false], ['it', 1280, 800, false], ['ru', 360, 640, true]]) {
  const tag = `${lang} ${w}×${h}`;
  await view(w, h, false, phone);
  await go('about:blank');
  await go(`http://localhost:${PORT}/test.html?view=steps&lang=${lang}&ns=xwr${w}${lang}${Date.now() % 100000}`);
  const up = await settled({ max: 30000, until: 'typeof __cmwExample === "function" && typeof Figure === "object" && !!window.MathJax && typeof MathJax.tex2svg === "function"' });
  ok(`${tag}: the page and MathJax are up (control)`, up.ok, up);
  if (!up.ok) continue;
  await ev('__cmwExample(1), 1'); await sleep(2500);
  await ev('Figure.open(), 1');
  const made = await settled({ max: 120000, until: `(() => { const w = document.querySelector('.xf-wait'), f = document.querySelector('.xf-fig'); return !!w && w.hidden && !!f && !!f.getAttribute('src') && f.complete; })()` });
  ok(`${tag}: the dialog's figure is made (control)`, made.ok, made);
  if (!made.ok) continue;
  await sleep(500);
  // (a rebuild with MathJax in: its first WAIT_MS)
  await ev(REBUILD(true));
  await settled({ max: 60000, until: `!document.querySelector('.xf-scroll').classList.contains('busy') && document.querySelector('.xf-wait').hidden` });
  const fr = await ev('window.__xwF');
  const early = fr.filter((f) => f.dt < WAIT_MS);
  info[tag + ' rebuild'] = { frames: fr.length, early: early.length, busyEarly: early.filter((f) => f.busy).length, lineEarly: early.filter((f) => f.line).length, hiddenEarly: early.filter((f) => f.figHidden).length };
  // (a frame drawn in the first WAIT_MS: one drawn later may show the line, as a build that takes a while does. A loaded
  // phone may draw none that early, and then the row holds for every frame it drew)
  ok(`${tag}: the rebuild ran (control: busy in its frames)`, fr.some((f) => f.busy), info[tag + ' rebuild']);
  ok(`${tag}: in a rebuild's first ${WAIT_MS} ms no wait line shows and the figure stays in view`, early.every((f) => !f.line && !f.figHidden), info[tag + ' rebuild']);
  // (MathJax set aside: the rebuild waits for it, then fails)
  await ev('window.__xwMJ = window.MathJax; window.MathJax = undefined; 1');
  await ev(REBUILD(false));
  for (const state of ['waiting', 'failed']) {
    if (state === 'failed') await settled({ max: 30000, until: `!document.querySelector('.xf-scroll').classList.contains('busy') && !document.querySelector('.xf-wait').hidden` });
    else await settled({ max: 10000, until: `!document.querySelector('.xf-wait').hidden` });
    await sleep(300);
    const m = info[`${tag} ${state}`] = await ev(READ);
    ok(`${tag}, ${state}: the wait line shows (control)`, !!m.text && !!m.words && (state === 'failed' ? !m.busy : m.busy), m);
    ok(`${tag}, ${state}: while the wait line shows, the old figure and its caption are hidden (visibility)`, m.figHidden && m.capHidden, m);
    ok(`${tag}, ${state}: the wait line's words meet no figure or caption on the paper`, !meets(m.words, m.fig) && !meets(m.words, m.cap), m);
    if (phone) ok(`${tag}, ${state}: the wait line fits whole inside the stage`, inside(m.words, m.stage), m);
    if (state === 'failed') ok(`${tag}, failed: the facts of the figure it did not replace are out of sight`, m.factsHidden, m);
  }
  // (the loupe on, the pointer over where the hidden figure is: no lens)
  if (!phone) {
    const lens = await ev(`(() => { const b = [...document.querySelectorAll('.xf-bar .xf-ico')][1]; if (!b.classList.contains('on')) b.click(); const f = document.querySelector('.xf-fig').getBoundingClientRect(); return { x: Math.round(f.left + f.width / 2), y: Math.round(f.top + f.height / 2) }; })()`);
    await move(lens.x, lens.y); await sleep(200); await move(lens.x + 8, lens.y + 6); await sleep(300);
    const shown = await ev(`!document.querySelector('.xf-loupe').hidden`);
    ok(`${tag}, failed: the loupe draws no lens over the hidden figure`, !shown, { shown });
    await ev(`(() => { const b = [...document.querySelectorAll('.xf-bar .xf-ico')][1]; if (b.classList.contains('on')) b.click(); return 1; })()`);
  }
  // (MathJax back: a rebuild shows the new figure again)
  await ev('window.MathJax = window.__xwMJ; 1');
  await ev(REBUILD(false));
  const back = await settled({ max: 60000, until: `!document.querySelector('.xf-scroll').classList.contains('busy') && document.querySelector('.xf-wait').hidden` });
  await sleep(400);
  const b = info[tag + ' back'] = await ev(READ);
  ok(`${tag}: with MathJax back, the rebuilt figure, its caption and its facts show again`, back.ok && !b.figHidden && !b.capHidden && !b.text && !b.factsHidden, b);
}
return { pass: fails.length === 0, fails: fails.slice(0, 60), info };
