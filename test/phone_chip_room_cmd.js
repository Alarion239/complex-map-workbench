// Phone landscape, a side sheet open (Display), the construction tool picked (Hyperbolic, example 1): the tall bar is out of sight under the
// sheet, so the plane's construction chip is the one sign that a tool is on, and the plane beside the sheet leaves it little room. Where
// the room is under 120 px (568 × 320, 600 × 320) the chip takes its compact form: only its "?" and its ×, each a 44 × 44 px target, side by
// side, whole and inside the plane, clear of the plane's keys and colour key, with no fragment of the sentence on show. The sentence is not
// lost: it stays in the chip's text for a screen reader and is the "?"'s tip. At 640 × 360 and 800 × 390 (control) the chip is unchanged:
// its words show, and its "?" and × are the small ones. Once the sheet closes the chip is whole again. The room it measured is not kept
// by a layout without the compact form: with the steps view's class off for one sync the chip is whole, and back on, at the same room, it is
// compact again (en, 568 and 600 × 320). In en, ru and it, light and dark. In the steps view (ci/suite_views.js). A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const SLACK = 0.5, TARGET = 44;
const frames = () => ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
const SAYS = { en: 'Pick the boundary', ru: 'Выберите границу', it: 'Scegli il bordo' };
const meets = (a, b) => a.l < b.r - SLACK && a.r > b.l + SLACK && a.t < b.b - SLACK && a.b > b.t + SLACK;
const read = () => ev(`(() => {
  const R = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return b.width || b.height ? { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height } : null; };
  const plot = document.getElementById('plotL'), chip = plot.querySelector(':scope > .draft-chip.cm-on'), t = chip && chip.querySelector('.cm-t');
  const q = chip && chip.querySelector('.cm-q'), x = chip && chip.querySelector('.cm-x');
  const cs = chip ? getComputedStyle(chip) : null;
  const others = [];
  for (const [name, sel] of [['colour key', ':scope > #leftLegend'], ['key', ':scope > .viewstack .vbtn'], ['readout', ':scope > .chip.readout']]) for (const e of plot.querySelectorAll(sel)) if (e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden') others.push({ name, ...R(e) });
  const words = t ? t.getBoundingClientRect() : null;
  return { plot: R(plot), chip: R(chip), shown: !!chip && cs.visibility === 'visible', q: R(q), x: R(x), qTip: q ? q.title : '', qExp: q ? q.getAttribute('aria-expanded') : null, text: t ? t.textContent : '',
    wordsShown: !!t && !!words && words.width > 1 && words.height > 1 && getComputedStyle(t).visibility !== 'hidden', others,
    sheet: document.documentElement.classList.contains('ph-split'), under: !!document.querySelector('.ph-ctx.tall.under') };
})()`);
for (const dark of [false, true]) for (const lang of ['en', 'ru', 'it']) for (const [w, h, compact] of [[568, 320, true], [600, 320, true], [640, 360, false], [800, 390, false]]) {
  if (dark && (w > 600 || lang === 'it')) continue;
  const tag = `${lang}${dark ? ' dark' : ''} ${w}×${h}`;
  await view(w, h, dark, true);
  await go(`http://localhost:${PORT}/test.html?view=steps&lang=${lang}&ns=pcr${w}${lang}${dark ? 'd' : ''}${Date.now() % 100000}`);
  await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR && __cmwSteps().ready.ready' });
  await ev(`__cmwExample(1); 1`);
  await settled({ max: 60000, until: '__cmwSteps().ready.ready' });
  await settled({ max: 20000, until: `!!document.querySelector('#constructTools .tool[data-tool="hyper"]')` });
  await ev(`document.querySelector('#constructTools .tool[data-tool="hyper"]').click(); 1`);
  await settled({ max: 20000, until: `document.documentElement.classList.contains('ph-ctx-tall') && !!document.querySelector('#plotL > .draft-chip.cm-on')` });
  await settled({ max: 20000, until: `!(document.getElementById('toastHost') || {}).firstElementChild` });
  await ev(`Phone.open('display'); 1`);
  await settled({ max: 20000, until: `document.documentElement.classList.contains('ph-split') && !!document.querySelector('.ph-ctx.tall.under')` });
  await frames(); await frames();
  const s = info[tag] = await read();
  ok(`${tag}: the Display sheet is open and the bar is out of sight under it (control)`, s.sheet && s.under, s);
  ok(`${tag}: the construction chip shows`, s.shown && !!s.chip, s);
  if (!s.chip) continue;
  ok(`${tag}: the chip stands inside the plane`, s.chip.l >= s.plot.l - SLACK && s.chip.t >= s.plot.t - SLACK && s.chip.r <= s.plot.r + SLACK && s.chip.b <= s.plot.b + SLACK, { chip: s.chip, plot: s.plot });
  ok(`${tag}: the chip's text still holds the tool's sentence (for a screen reader)`, s.text.includes(SAYS[lang]), s.text);
  if (compact) {
    ok(`${tag}: the compact chip shows no part of the sentence`, !s.wordsShown, { text: s.text });
    ok(`${tag}: the "?" is a 44 × 44 px target, whole and inside the plane`, !!s.q && Math.abs(s.q.w - TARGET) <= SLACK && Math.abs(s.q.h - TARGET) <= SLACK && s.q.l >= s.plot.l - SLACK && s.q.b <= s.plot.b + SLACK && s.q.t >= s.plot.t - SLACK && s.q.r <= s.plot.r + SLACK, { q: s.q, plot: s.plot });
    ok(`${tag}: the × is a 44 × 44 px target, whole and inside the plane`, !!s.x && Math.abs(s.x.w - TARGET) <= SLACK && Math.abs(s.x.h - TARGET) <= SLACK && s.x.l >= s.plot.l - SLACK && s.x.b <= s.plot.b + SLACK && s.x.t >= s.plot.t - SLACK && s.x.r <= s.plot.r + SLACK, { x: s.x, plot: s.plot });
    ok(`${tag}: the "?" and × stand side by side`, !!s.q && !!s.x && !meets(s.q, s.x) && Math.abs(s.q.t - s.x.t) <= SLACK, { q: s.q, x: s.x });
    ok(`${tag}: the "?"'s tip is the tool's sentence`, s.qTip.includes(SAYS[lang]), s.qTip);
    ok(`${tag}: the chip's surface lies behind both targets, the "?" and the ×`, !!s.q && !!s.x && s.chip.l <= s.q.l + SLACK && s.chip.r >= s.q.r - SLACK && s.chip.l <= s.x.l + SLACK && s.chip.r >= s.x.r - SLACK, { chip: s.chip, q: s.q, x: s.x });
    ok(`${tag}: the "?" is no expander (no aria-expanded) while the chip is compact`, s.qExp === null, s.qExp);
    // (a press on the "?" shows the tool's how-to whole in a message that stays until its ×)
    await ev(`document.querySelector('#plotL > .draft-chip.cm-on .cm-q').click(); 1`);
    await settled({ max: 5000, until: `!!document.querySelector('#toastHost .toast')` });
    await frames(); await frames();
    const m = info[tag + ' how-to'] = await ev(`(() => {
      const t = document.querySelector('#toastHost .toast'), sp = t && t.firstElementChild, b = t && t.getBoundingClientRect(), pl = document.getElementById('plotL').getBoundingClientRect();
      return { text: sp ? sp.textContent : '', whole: !!sp && sp.scrollHeight <= sp.clientHeight + 1, shown: !!t && getComputedStyle(t).visibility === 'visible' && !!b && b.width > 0, sticky: !!t && t.hasAttribute('data-sticky'), x: !!(t && t.querySelector('.toast-x')), clamp: sp ? getComputedStyle(sp).webkitLineClamp : '', box: b && { l: b.left, t: b.top, r: b.right, b: b.bottom }, plot: { l: pl.left, t: pl.top, r: pl.right, b: pl.bottom } };
    })()`);
    ok(`${tag}: the "?" shows the how-to in a message, whole (no line clamp)`, m.shown && m.text.length > 20 && m.whole && m.clamp === 'none', m);
    ok(`${tag}: the compact chip stays shown while its how-to message is up`, (await read()).shown, m);
    ok(`${tag}: the how-to message stays until its ×`, m.sticky && m.x, m);
    await ev(`document.querySelector('#toastHost .toast .toast-x').click(); 1`);
    await settled({ max: 5000, until: `!document.querySelector('#toastHost .toast:not(.toast-out)')` });
    // (the how-to is the compact chip's: once the sheet closes and the chip is whole again it goes, and is never left over the plane under the bar, off the screen's top)
    await ev(`document.querySelector('#plotL > .draft-chip.cm-on .cm-q').click(); 1`);
    await settled({ max: 5000, until: `!!document.querySelector('#toastHost .toast[data-whole]')` });
    await ev(`Phone.close(); 1`);
    await settled({ max: 20000, until: `!document.documentElement.classList.contains('ph-split')` });
    await frames(); await frames();
    await settled({ max: 5000, until: `!document.querySelector('#toastHost .toast:not(.toast-out)')` });
    const gone = await ev(`(() => { const t = document.querySelector('#toastHost .toast:not(.toast-out)'); const b = t && t.getBoundingClientRect(); return { left: !!t, top: b ? b.top : null }; })()`);
    ok(`${tag}: the chip's how-to message is gone once the sheet closes`, !gone.left, gone);
    await ev(`Phone.open('display'); 1`);
    await settled({ max: 20000, until: `document.documentElement.classList.contains('ph-split') && !!document.querySelector('.ph-ctx.tall.under')` });
    await frames(); await frames();
    for (const o of s.others) ok(`${tag}: the chip lies on no ${o.name}`, !meets(s.chip, o), { chip: s.chip, [o.name]: o });
  } else {
    ok(`${tag}: the chip's words show, as before (control)`, s.wordsShown && s.chip.w >= 120, { chip: s.chip });
    ok(`${tag}: the "?" is the small one, as before (control)`, !!s.q && s.q.w < TARGET - 4, s.q);
  }
  if (compact && lang === 'en' && !dark) {
    // (the chip that was left for a layout that has no compact form, and comes back to the same room, is measured afresh and is compact again: the room it measured before is not kept)
    // (the steps view's class off for one sync, as a layout without the compact form, then on: the plane's width, keys, colour key, language and tool are the same)
    const back = await ev(`(() => {
      const rc = document.documentElement.classList, chip = () => document.querySelector('#plotL > .draft-chip.cm-on');
      rc.remove('sv'); Construct.syncChip();
      const off = chip().classList.contains('cm-tiny');
      rc.add('sv'); Construct.syncChip();
      return { off, on: chip().classList.contains('cm-tiny') };
    })()`);
    ok(`${tag}: in a layout without the compact form the chip is whole`, back.off === false, back);
    ok(`${tag}: back in the steps view, at the same room, the chip is compact again`, back.on === true, back);
  }
  await ev(`Phone.close(); 1`);
  await settled({ max: 20000, until: `!document.documentElement.classList.contains('ph-split')` });
  await frames(); await frames();
  const c = info[tag + ' sheet closed'] = await read();
  ok(`${tag}: once the sheet closes the chip's "?" is the small one again`, !c.chip || !c.q || c.q.w < TARGET - 4, c);
}
return { pass: fails.length === 0, fails: fails.slice(0, 60), info };
