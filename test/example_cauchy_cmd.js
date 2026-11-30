// The Cauchy example (issue #293): an example may name its curve (`selected`, a shape's index or id), so the one example with its
// three functions (1/z, z + 1/z, e^{1/z}: a chain of three, the first on, the others bypassed) opens in the Cauchy style with its circle
// selected, in English and in Russian; with the first bypassed and each of the others turned on in turn, the circle stays selected and the
// pole of 1/z and of z + 1/z is found by the formula where the essential singularity of e^{1/z} is not; another example takes the
// selection away.
// It runs in the steps view (ci/suite_views.js: steps({ pin: true })): the examples open there, the circle is selected
// in the shown plane.
// A command file for a CDP daemon.
const fails = [];
const ok = (name, pass, detail) => { if (!pass) fails.push(`${name}: ${JSON.stringify(detail)}`); };
await view(1440, 900, false, false);
// (a language change reloads the page, so each language is a page opened in it: the load event is waited for; the view is the
// one the kit pins, the steps view for this suite's tag)
const STATE = { shapes: [], steps: [{ type: 'sin', params: {}, on: true }], srcView: { cx: 0, cy: 0, s: 80 }, view: { main: 'xy' } };
const open = async (lang) => {
  await loadView(null, 'excauchy' + lang + Date.now(), STATE, { lang });
  await settled({ until: `typeof __cmwExample === 'function' && I18N.lang === '${lang}'` });
};
await open('en');
if (!(await isSteps())) return { pass: false, fails: ['the page is not in the steps view (this suite is tagged steps({ pin: true }) in ci/suite_views.js)'] };
// the Cauchy examples by their order: the first whose name starts with the Cauchy word is the first of three
const names = await ev(`(() => { const out = []; for (let i = 0; i < 80; i++) { try { __cmwExample(i); } catch (e) { break; } const l = document.querySelector('#examplesBtn .exlabel'); out.push(l ? l.textContent : ''); } return out; })()`);
const i0 = names.findIndex((n) => /^Cauchy: one circle, three functions/.test(n));
ok('the Cauchy example exists', i0 > 0, names);
const state = () => ev(`(() => { const p = __cmwP(), c = __cmwCauchy(); return { sel: __cmwPlaneMenu().selected(), first: p.shapes[0] && p.shapes[0].id, dc: p.figure.dc, cauchy: c && c.name, label: document.querySelector('#examplesBtn .exlabel').textContent, poles: c ? c.poles.length : -1, formula: c ? c.formula : null }; })()`);
// the chip's ⋯ menu of step k: its bypass item (Bypass this step, or Turn this step back on)
const toggleStep = async (k) => {
  const was = await ev(`__cmwP().steps[${k}].on !== false`);
  await settled({ max: 8000, until: `!document.querySelector('.pop.menu') && !!document.querySelector('#svStrip .sv-step[data-k="${k + 1}"] .sv-more')` });
  await ev(`document.querySelector('#svStrip .sv-step[data-k="${k + 1}"] .sv-more').click()`);
  await settled({ max: 8000, until: `[...document.querySelectorAll('.pop.menu [role=menuitem]')].some((x) => /Bypass this step|Turn this step back on/.test(x.textContent))` });
  const hit = await ev(`(() => { const m = [...document.querySelectorAll('.pop.menu [role=menuitem]')].find((x) => /Bypass this step|Turn this step back on/.test(x.textContent)); if (m) m.click(); return !!m; })()`);
  ok(`step ${k + 1}'s menu has its bypass item`, hit, k);
  await settled({ max: 8000, until: `__cmwP().steps[${k}].on !== false ? ${!was} : ${was}` });
  await settled({ max: 8000, until: `!document.querySelector('.pop.menu')` });
  await settled();
};
const ons = () => ev(`__cmwP().steps.map((x) => x.on !== false)`);
for (const [lang, exp] of [['en', /^Cauchy: /], ['ru', /^Коши: /]]) {
  await open(lang);
  await ev(`__cmwExample(${i0})`); await settled();
  let s = await state();
  ok(`${lang}: the example opens in the Cauchy style`, s.dc === 'cauchy', s);
  // (the plane's selection itself: the Cauchy plot alone would pick the only closed curve)
  ok(`${lang}: the example has its circle selected`, !!s.sel && s.sel === s.first && !!s.cauchy, s);
  ok(`${lang}: the example is named in the language`, exp.test(s.label), s);
  ok(`${lang}: it loads with 1/z on and the other two bypassed`, JSON.stringify(await ons()) === '[true,false,false]', await ons());
  ok(`${lang}: its pole is found by the formula`, s.formula === true && s.poles === 1, s);
  if (lang !== 'en') continue;
  for (const k of [1, 2]) {
    await ev(`__cmwExample(${i0})`); await settled();
    await toggleStep(0); await toggleStep(k);
    ok(`en: only step ${k + 1} is on`, JSON.stringify(await ons()) === JSON.stringify([0, 1, 2].map((j) => j === k)), await ons());
    s = await state();
    ok(`en: step ${k + 1} in the Cauchy style, its circle still selected`, s.dc === 'cauchy' && !!s.sel && !!s.cauchy, s);
    if (k === 1) ok('en: z + 1/z has its pole found by the formula', s.formula === true && s.poles === 1, s);
    else ok('en: the essential singularity is not drawn by the formula', s.formula === false, s);
  }
}
await open('en');
// another example takes the Cauchy style and the selection away
await ev(`__cmwExample(1)`); await settled();
const after = await state();
ok('another example leaves the Cauchy style and has no curve selected', after.dc !== 'cauchy' && !after.cauchy && !after.sel, after);
// the selection is the planes', not the saved state's: a link made from an example does not carry it
await ev(`__cmwExample(${i0})`); await settled();
const fig = await ev(`JSON.stringify(__cmwP().figure)`);
ok('the saved state does not carry the selection', !/"selected"/.test(fig), fig.slice(0, 200));
return { pass: fails.length === 0, fails };
