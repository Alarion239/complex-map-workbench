// An example's lane carries an "About this example" disclosure that shows the whole blurb, closed to start with (#640). ?view=steps
// (ci/suite_views.js), at 1024 × 768 and, on a phone, 390 × 844 (touch), in en, ru and it: the lane of an example with a blurb holds
// a real button, aria-expanded false, named "About this example" in that language; a click opens it (aria-expanded true, the blurb
// shown whole in the lane), Enter and Space with the button focused close and open it again; the next example starts it closed with
// its own blurb; a lane given no blurb has no button. On the phone the opened lane keeps its height and the plane's box does not
// move or shrink, and the blurb scrolls inside the lane (its text box holds it, its scroll height covers the blurb). A command file for
// a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const NAMES = { en: 'About this example', ru: 'Об этом примере', it: 'Informazioni su questo esempio' };
const LANE = `document.querySelector('.tour-lane[data-lane="example"]')`;
const PROBE = `(() => {
  const l = ${LANE};
  if (!l) return null;
  const b = l.querySelector('.tl-about'), m = l.querySelector('.tl-more'), tx = l.querySelector('.tl-text'), r = l.getBoundingClientRect();
  const slot = document.getElementById('tourSlot'), stage = slot && slot.parentElement, cvs = stage ? [...stage.querySelectorAll('canvas')].map((c) => c.getBoundingClientRect()) : [];
  const pr = cvs.sort((a, b) => b.width * b.height - a.width * a.height)[0] || null;
  return { name: (document.querySelector('#examplesBtn .exlabel') || {}).textContent, has: !!b, expanded: b ? b.getAttribute('aria-expanded') : null,
    label: b ? (b.getAttribute('aria-label') || b.textContent) : null, tag: b ? b.tagName : null, shown: !!m && !m.hidden && m.getClientRects().length > 0,
    more: m ? m.textContent : null, laneH: Math.round(r.height), textH: tx.clientHeight, scrollH: tx.scrollHeight, cutW: tx.scrollWidth - tx.clientWidth,
    plane: pr ? [Math.round(pr.left), Math.round(pr.top), Math.round(pr.width), Math.round(pr.height)] : null, active: document.activeElement === b };
})()`;
const opened = (v) => `(() => { const b = document.querySelector('.tour-lane[data-lane="example"] .tl-about'); return !!b && b.getAttribute('aria-expanded') === '${v}'; })()`;
for (const lang of ['en', 'ru', 'it']) for (const [w, h, ph] of [[1024, 768, false], [390, 844, true]]) {
  const tag = `${lang} ${w}`;
  await view(w, h, false, ph);
  await go(`http://localhost:${PORT}/test.html?ns=exabout-${lang}-${w}-${Date.now() % 1000000}&view=steps${lang === 'en' ? '' : '&lang=' + lang}`);
  await settled({ until: `typeof Tour !== 'undefined' && typeof __cmwExample === 'function' && document.readyState === 'complete'` });
  for (let k = 0; k < 40 && !(await ev(`(() => { try { return __cmwExample(0); } catch (e) { return false; } })()`)); k++) await settled({ floor: 100 });
  await ev(`(() => { Tour.dismissSuggestion(); Tour.auto(false); return 1; })()`);
  // (examples 1 and 2 have a Try line, so a lane, and a blurb)
  const seen = [];
  for (const i of [1, 2]) {
    ok(`${tag}: example ${i} opened`, await ev(`(() => { try { return __cmwExample(${i}); } catch (e) { return false; } })()`) === true, i);
    const laid = await settled({ only: true, until: `(() => { const l = ${LANE}; return !!l && !!l.querySelector('.tl-about') && (document.querySelector('#examplesBtn .exlabel') || {}).textContent !== ${JSON.stringify(seen.length ? seen[seen.length - 1].name : null)}; })()`, max: 4000 });
    ok(`${tag}: example ${i}: the lane has the disclosure`, laid.ok, laid);
    const p0 = await ev(PROBE);
    if (!p0) { ok(`${tag}: example ${i}: a lane`, false, null); continue; }
    ok(`${tag}: example ${i}: a real button, closed to start with`, p0.tag === 'BUTTON' && p0.expanded === 'false' && !p0.shown, p0);
    ok(`${tag}: example ${i}: named "${NAMES[lang]}"`, p0.label === NAMES[lang], p0.label);
    // by tap
    await ev(`${LANE}.querySelector('.tl-about').click(); 1`);
    await settled({ only: true, until: opened('true'), max: 2000 });
    const p1 = await ev(PROBE);
    ok(`${tag}: example ${i}: a click opens it and shows the blurb`, p1.expanded === 'true' && p1.shown && p1.more.length > 20, p1);
    ok(`${tag}: example ${i}: the lane keeps its height opened`, Math.abs(p1.laneH - p0.laneH) <= 1, [p0.laneH, p1.laneH]);
    ok(`${tag}: example ${i}: the plane's box does not move or shrink`, JSON.stringify(p1.plane) === JSON.stringify(p0.plane), [p0.plane, p1.plane]);
    ok(`${tag}: example ${i}: the lane's text holds the blurb inside itself (it scrolls where it is taller)`, p1.cutW <= 1 && p1.textH <= p1.laneH && p1.scrollH >= p1.textH, p1);
    // by keyboard, the button focused
    await ev(`${LANE}.querySelector('.tl-about').focus(); 1`);
    await key('Enter'); await settled({ only: true, until: opened('false'), max: 2000 });
    const p2 = await ev(PROBE);
    ok(`${tag}: example ${i}: Enter closes it`, p2.expanded === 'false' && !p2.shown && p2.active, p2);
    await key(' '); await settled({ only: true, until: opened('true'), max: 2000 });
    const p3 = await ev(PROBE);
    ok(`${tag}: example ${i}: Space opens it, the button keeps the focus`, p3.expanded === 'true' && p3.shown && p3.active && p3.more === p1.more, p3);
    seen.push({ name: p0.name, more: p3.more });
  }
  ok(`${tag}: the two examples have blurbs of their own`, seen.length === 2 && seen[0].more !== seen[1].more, seen.map((s) => s.name));
  // (the second example was opened with the first one's lane open: it began closed, as the checks above read)
  // no blurb, no button
  await ev(`Tour.lane({ id: 'example', title: 'x', label: 'x', body: 'Try: x', acts: [], onClose: () => {}, about: null }); 1`);
  const pn = await ev(PROBE);
  ok(`${tag}: a lane with no blurb has no button`, !!pn && !pn.has, pn);
  info[tag] = { examples: seen.map((s) => s.name) };
}
return { pass: fails.length === 0, fails: fails.slice(0, 40), info };
