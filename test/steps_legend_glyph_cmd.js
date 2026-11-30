// The landscape phone's colour key in the steps view is a folded glyph with none of the head's words: at 915 × 412 (a phone, in en, ru and
// it) the key is shown folded, and its summary words (.lg-sum) are not in it. In the steps view (ci/suite_views.js; its page asks
// ?view=steps through loadView). A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const ST = { v3: true, v4: true, v5: true, shapes: [], steps: [{ type: 'sin', params: {}, on: true }], srcView: { cx: 0, cy: 0, s: 80 } };
for (const lang of ['en', 'ru', 'it']) {
  await view(915, 412, false, true);
  await loadView('steps', 'slg' + lang + Date.now(), ST, { lang });
  await settled({ max: 60000, until: "typeof __cmwSteps === 'function' && __cmwSteps().on && __cmwSteps().ready.ready" });
  await settled({ max: 10000, floor: 600, until: "!!document.getElementById('leftLegend')" });
  const g = info[lang] = await ev(`(() => { const lg = document.getElementById('leftLegend'); const r = lg && lg.getBoundingClientRect(); return { here: !!lg, shown: !!lg && lg.getClientRects().length > 0 && r.width > 0, folded: !!lg && lg.classList.contains('collapsed'), sum: !!(lg && lg.querySelector('.lg-sum')), phone: document.documentElement.classList.contains('ph') && document.documentElement.classList.contains('ph-land'), w: r && Math.round(r.width) }; })()`);
  ok(`${lang} 915 × 412: the page is a landscape phone and the colour key is shown (control)`, g.phone && g.here && g.shown, g);
  ok(`${lang} 915 × 412: the colour key is the folded glyph`, g.folded, g);
  ok(`${lang} 915 × 412: the glyph carries none of the head's words (no .lg-sum)`, !g.sum, g);
}
return { pass: fails.length === 0, fails, info };
