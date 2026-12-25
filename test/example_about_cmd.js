// An example's lane carries an "About this example" disclosure that shows the whole blurb, closed to start with (#640). ?view=steps
// (ci/suite_views.js), at 1024 × 768 and, on a phone, 390 × 844 (touch), in en, ru and it: the lane of an example with a blurb holds
// a real button, aria-expanded false, named "About this example" in that language; a click opens it (aria-expanded true, the blurb
// shown whole in the lane), Enter and Space with the button focused close and open it again; the next example starts it closed with
// its own blurb; a lane given no blurb has no button. On the phone the opened lane keeps its height and the plane's box does not
// move or shrink, and the blurb scrolls inside the lane (its text box holds it, its scroll height covers the blurb), in whole lines
// (no line is cut across its glyphs at the lane's edge), with a fade where more lies below. On the phone every example's lane
// (1-25), in each language: the mark is the icon alone (not the words), the closed lane is as tall as it is with the mark's slot
// taken out of the text, a 24 × 24 box centred on the mark (and a 44 × 44 one where the button gives it) answers to the button at its
// corners and centre and stays clear of the lane's own buttons, and the Mountain King's lane (the song's, in soundhooks.js) has the
// disclosure too, its glyph at least 2 px from every rect of the line's text; the button points at its text with aria-controls. A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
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
    titleShown: !!l.querySelector('.tl-title') && l.querySelector('.tl-title').getClientRects().length > 0, controls: b ? b.getAttribute('aria-controls') : null, moreId: m ? m.id : null, fade: tx.classList.contains('more-below'),
    plane: pr ? [Math.round(pr.left), Math.round(pr.top), Math.round(pr.width), Math.round(pr.height)] : null, active: document.activeElement === b };
})()`;
const HITS = (lang) => `(() => {
  const l = ${LANE}, b = l && l.querySelector('.tl-about');
  if (!b || b.parentNode !== l) return null;
  const r = b.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, ps = getComputedStyle(b, '::before');
  const x0 = r.left + parseFloat(ps.left), y0 = r.top + parseFloat(ps.top), x1 = x0 + parseFloat(ps.width), y1 = y0 + parseFloat(ps.height);
  const own = (x, y) => { const e = document.elementFromPoint(x, y); return !!e && (e === b || b.contains(e)); };
  const box = (d) => [[cx, cy], [cx - d, cy - d], [cx + d, cy - d], [cx - d, cy + d], [cx + d, cy + d]].every(([x, y]) => own(x, y));
  const acts = [...l.querySelectorAll('.tl-acts > *')].map((e) => e.getBoundingClientRect()).filter((a) => a.width);
  const gm = { x0: cx - 6, x1: cx + 6, y0: cy - 6, y1: cy + 6 }, trc = l.querySelector('.tl-text').getBoundingClientRect();
  let gap = 1e9;
  const wk = document.createTreeWalker(l.querySelector('.tl-text'), NodeFilter.SHOW_TEXT);
  for (let n = wk.nextNode(); n; n = wk.nextNode()) {
    if (!n.parentElement || !n.parentElement.getClientRects().length || n.parentElement.closest('[hidden], .tl-slot')) continue;
    const rg = document.createRange(); rg.selectNodeContents(n);
    for (const q of rg.getClientRects()) {
      if (!q.width || q.bottom <= trc.top || q.top >= trc.bottom) continue;
      gap = Math.min(gap, Math.hypot(Math.max(q.left - gm.x1, gm.x0 - q.right, 0), Math.max(q.top - gm.y1, gm.y0 - q.bottom, 0)));
    }
  }
  const hasBut = b.getAttribute('aria-label') === ${JSON.stringify(NAMES[lang])};
  const slot = l.querySelector('.tl-slot'), pho = getComputedStyle(document.documentElement).getPropertyValue('--ph-tour');
  const laneH = Math.round(l.getBoundingClientRect().height);
  slot.style.display = 'none'; window.dispatchEvent(new Event('resize'));
  const laneNoSlot = Math.round(l.getBoundingClientRect().height);
  slot.style.display = ''; window.dispatchEvent(new Event('resize'));
  const has44 = cx - x0 >= 22 && x1 - cx >= 22 && cy - y0 >= 22 && y1 - cy >= 22;
  return { bw: Math.round(r.width), bh: Math.round(r.height), laneH, laneNoSlot, gap: Math.round(gap * 10) / 10, hit24: box(11), has44, hit44: has44 ? box(21) : null, hasBut,
    song: /♫/.test((l.querySelector('.tl-title') || {}).textContent || '') && hasBut,
    box: [x0, y0, x1, y1].map(Math.round), mark: [r.left, r.top, r.right, r.bottom].map(Math.round), acts: acts.map((a) => [a.left, a.top, a.right, a.bottom].map(Math.round)), tx: (() => { const t = l.querySelector('.tl-text').getBoundingClientRect(); return [t.left, t.top, t.right, t.bottom].map(Math.round); })(),
    overlap: acts.some((a) => a.left < x1 - 0.5 && a.right > x0 + 0.5 && a.top < y1 - 0.5 && a.bottom > y0 + 0.5), pho };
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
    ok(`${tag}: example ${i}: the opened text shows whole lines (a multiple of 17 px) and its button points at it`, p1.textH % 17 === 0 && p1.controls === 'tourLaneMore' && p1.moreId === 'tourLaneMore', [p1.textH, p1.controls]);
    ok(`${tag}: example ${i}: ${ph ? 'on the phone the opened lane shows the blurb alone' : 'the opened lane keeps its Try line'}`, p1.titleShown === !ph, p1.titleShown);
    ok(`${tag}: example ${i}: a fade says more lies below where the text scrolls`, p1.fade === (p1.scrollH > p1.textH + 1), [p1.fade, p1.scrollH, p1.textH]);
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
  if (!ph) continue;
  // the phone: every example's lane
  let song = 0;
  for (let i = 1; i <= 25; i++) {
    const was = await ev(`(document.querySelector('#examplesBtn .exlabel') || {}).textContent`);
    if (await ev(`(() => { try { return __cmwExample(${i}); } catch (e) { return false; } })()`) !== true) { ok(`${tag}: example ${i} opened`, false, i); continue; }
    const g = await settled({ only: true, until: `(() => { const l = ${LANE}; return !!l && (document.querySelector('#examplesBtn .exlabel') || {}).textContent !== ${JSON.stringify(was)}; })()`, max: 4000 });
    if (!g.ok) continue;   // (an example without a lane)
    await settled({ floor: 150 });
    const h = await ev(HITS(lang));
    if (!h) { ok(`${tag}: example ${i}: the mark hangs on the lane`, false, null); continue; }
    if (h.song) song++;
    ok(`${tag}: example ${i}: the mark is the icon alone`, h.bw <= 24 && h.bh <= 24 && h.bw > 0, [h.bw, h.bh]);
    ok(`${tag}: example ${i}: the closed lane is as tall as without the mark's slot`, h.laneH === h.laneNoSlot, [h.laneH, h.laneNoSlot]);
    ok(`${tag}: example ${i}: the mark's glyph is clear of the text by at least 2 px`, h.gap >= 2, h.gap);
    ok(`${tag}: example ${i}: a 24 × 24 box centred on the mark answers to the button`, h.hit24 === true, h);
    ok(`${tag}: example ${i}: a 44 × 44 box, where the button gives it, answers to the button`, !h.has44 || h.hit44 === true, h);
    ok(`${tag}: example ${i}: the hit area stays clear of the lane's buttons`, !h.overlap, h);
  }
  ok(`${tag}: the Mountain King's lane has the disclosure, named "${NAMES[lang]}"`, song === 1, song);
}
return { pass: fails.length === 0, fails: fails.slice(0, 40), info };
