// A caption word MathJax cannot set in the figure's font is reported, not left to print blank. A Russian figure's
// point «задний край» is typeset through MathJax's STIX2 font, whose Cyrillic range loads on demand; when it cannot load,
// MathJax gives the word as an SVG <text> in a system font (a renderer without that font, and the PDF, leave it blank), or its
// retry is rejected and the word has no box at all (01-composer.js mjTex). The suite stubs MathJax.tex2svg for that word, as
// the cloud containers cannot reach the CDN the range comes from:
// - the range answers with a <text> fallback: the figure the build returns lists the word (fontFallback), and the export
//   dialog says which words may print blank or in another font (.xf-warn, in a polite status region of its own under the
//   facts, not inside them), in the figure's language; the line is written once: after an option rebuilds the facts, the same
//   node still stands (a screen reader reads a region again whenever it is written);
// - the retry rejected: the same, after the build's 8 passes;
// - a build that fails while the warning shows: the failure shows once, on the wait line (aria-hidden), and is announced once, by a visually hidden warning in the status region; the warning of the figure before is gone, and the next build takes the wait line out of aria-hidden;
// - a fallback is not kept: with the stub gone, the same words come out as glyph paths, no fallback listed, and the dialog has
//   no such warning (control).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
await view(1440, 900, false, false);
const ns = 'figfb' + Date.now();
await seed(ns, { v3: true, v4: true, steps: [{ type: 'custom', params: { expr: 'exp(z)', cut: 180 }, on: true }, { type: 'custom', params: { expr: 'z^2', cut: 180 }, on: true }],
  shapes: [{ id: 'p1', kind: 'point', p: [1, 0.5], stage: 1, label: 'задний край' }], nextId: 50, focus: 0, rightMode: 'image', sv: { at: 1, T: 0 } });
await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=ru&view=steps`);
await settled({ max: 60000, until: "typeof __cmwSteps === 'function' && !!window.GLR && __cmwSteps().ready.ready && !!window.MathJax && typeof MathJax.tex2svg === 'function' && !!window.__cmwFig" });
// the stub: the word's TeX comes back as MathJax's fallback (a <text> node), or throws a retry that is rejected; no stub: MathJax's own
await ev(`(() => {
  const real = window.MathJax.tex2svg.bind(window.MathJax);
  window.__fb = { mode: 'real' };
  window.MathJax.tex2svg = (tex, o) => {
    if (!/задний|край/.test(tex) || window.__fb.mode === 'real') return real(tex, o);
    if (window.__fb.mode === 'reject') { const p = Promise.reject(new Error('range')); p.catch(() => {}); throw Object.assign(new Error('range'), { retry: p }); }
    const d = document.createElement('div');
    d.innerHTML = '<svg viewBox="0 -750 4000 1000" width="9ex" height="2ex"><text transform="scale(1,-1)" font-size="958px" font-family="serif">' + tex.replace(/[<&]/g, '') + '</text></svg>';
    return d;
  };
  return 1;
})()`);
const BUILD = `(async () => { const f = await __cmwFig.build({ for: 'article', cols: 2, capInImage: true }); return { fb: f.fontFallback === undefined ? null : f.fontFallback, serif: (f.svg.match(/font-family="serif"/g) || []).length, uses: (f.svg.match(/<use /g) || []).length }; })()`;
const openDialog = async () => {
  await key('e', 2);   // Ctrl+E
  await settled({ max: 20000, until: "!!document.querySelector('.modal.xf')" });
  await settled({ max: 60000, until: "!!(document.querySelector('.modal.xf .xf-facts') || {}).textContent" });
};
const warnText = () => ev("[...document.querySelectorAll('.modal.xf .xf-warn')].map((e) => e.textContent).join(' | ')");
const closeDialog = async () => {
  await key('Escape');
  await settled({ max: 5000, until: "!document.querySelector('.modal.xf')" });
};
const dialogWarn = async () => { await openDialog(); const t = await warnText(); await closeDialog(); return t; };
await ev("window.__fb.mode = 'text'; 1");
const a = await ev(BUILD);
info.text = a;
ok('a <text> fallback: the figure lists the words that fell back (fontFallback)', !!a.fb && a.fb.join(' ').includes('задний') && a.fb.join(' ').includes('край'), a);
await openDialog();
const aw = await warnText();
info.textWarn = aw;
ok('a <text> fallback: the export dialog says which words may print blank or in another font, in Russian', /Эти слова/.test(aw) && /задний/.test(aw) && /край/.test(aw) && /другим шрифтом/.test(aw) && /Повторите экспорт/.test(aw), aw);
const reg = await ev(`(() => { const w = document.querySelector('.modal.xf .xf-warn'), r = w && w.parentElement, f = document.querySelector('.modal.xf .xf-facts'); if (w) w.__mark = 1;
  return { region: r && r.className, role: r && r.getAttribute('role'), inFacts: !!(w && f.contains(w)), facts: f.textContent.includes('задний') }; })()`);
ok('the warning is in a status region of its own (xf-warns), not inside the facts', reg.region === 'xf-warns' && reg.role === 'status' && reg.inFacts === false && reg.facts === false, reg);
// an option rebuilds the facts: the warning is not written again
const f0 = await ev("document.querySelector('.modal.xf .xf-facts').textContent");
await ev("document.querySelector('#xfCols > button[data-v=\"2\"]').click(); 1");
await settled({ max: 30000, until: `document.querySelector('.modal.xf .xf-facts').textContent !== ${JSON.stringify(f0)}` });
const kept = await ev("(() => { const w = document.querySelector('.modal.xf .xf-warn'); return { mark: w && w.__mark, text: w && w.textContent }; })()");
ok('after an option rebuilds the facts, the same warning node stands (not written again)', kept.mark === 1 && /задний/.test(kept.text), kept);
// a build that fails while the dialog is open (MathJax gone for good: the build waits 20 s for it and gives up): the warning of
// the figure before it is taken down
await ev("window.__fb.stub = window.MathJax.tex2svg; window.MathJax.tex2svg = undefined; 1");
await ev("document.querySelector('#xfCols > button[data-v=\"1\"]').click(); 1");
await settled({ max: 60000, until: "/ещё загружается/.test((document.querySelector('.modal.xf .xf-wait') || {}).textContent || '') && !document.querySelector('.modal.xf .xf-wait').hidden" });
const stale = await warnText();
info.afterFail = stale;
info.failLine = await ev("document.querySelector('.modal.xf .xf-wait').textContent");
const failReg = await ev(`(() => { const w = document.querySelector('.modal.xf .xf-warn'), r = w && w.parentElement, q = document.querySelector('.modal.xf .xf-wait'), sr = getComputedStyle(w); return { n: document.querySelectorAll('.modal.xf .xf-warn').length, region: r && r.className, role: r && r.getAttribute('role'), srClass: w.classList.contains('xf-sr'), srClip: sr.position === 'absolute' && parseFloat(sr.width) <= 1, waitText: q.textContent, waitHidden: q.hidden, waitAria: q.getAttribute('aria-hidden') }; })()`);
ok('a build that fails: the failure is announced once, in the status region, and the warning of the figure before is gone', /ещё загружается/.test(stale) && !/задний/.test(stale) && failReg.n === 1 && failReg.region === 'xf-warns' && failReg.role === 'status', { stale, failReg });
ok('a build that fails: it shows once, on the wait line (the warnings\' copy is visually hidden, .xf-sr), which a screen reader skips (aria-hidden)', failReg.waitHidden === false && failReg.waitText === stale && failReg.srClass && failReg.srClip && failReg.waitAria === 'true', failReg);
await ev("window.MathJax.tex2svg = window.__fb.stub; 1");
await ev("document.querySelector('#xfCols > button[data-v=\"2\"]').click(); 1");
await settled({ max: 60000, until: "(document.querySelector('.modal.xf .xf-wait') || {}).hidden === true" });
info.afterRebuild = await ev("document.querySelector('.modal.xf .xf-wait').getAttribute('aria-hidden')");
ok('the next build takes the wait line out of aria-hidden', info.afterRebuild === null, info.afterRebuild);
await closeDialog();
await ev("window.__fb.mode = 'reject'; 1");
const b = await ev(BUILD);
info.reject = b;
ok('a rejected retry: the figure lists the words after the build\'s passes', !!b.fb && b.fb.join(' ').includes('задний') && b.fb.join(' ').includes('край'), b);
await ev("window.__fb.mode = 'real'; 1");
const c = await ev(BUILD);
info.real = c;
ok('control: with the range loading, the same words are glyph paths and nothing is listed', Array.isArray(c.fb) && c.fb.length === 0 && c.serif === 0 && c.uses > 50, c);
const cw = await dialogWarn();
info.realWarn = cw;
ok('control: the dialog has no such warning', !/задний/.test(cw), cw);
const L = logs().filter((l) => l.t === 'EXC');
ok('no page exceptions', L.length === 0, L.slice(0, 3));
return { pass: fails.length === 0, fails, info };
