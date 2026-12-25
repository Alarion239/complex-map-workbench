// The plane's note (the sentence a plane draws on paper, here the Cauchy style's "drawn on z, where its curve lies: colour from z"
// with the colour plane T past z) stands clear of the plane's buttons on a phone: its box, as drawn, meets none of the
// visible buttons of the pane (the rail of Sphere, Display options, Fit view and the globe key), its readout and its colour key, and lies inside the pane, and its words
// are centred in that box (the box is centred in the room left of the rail, or, where a pane too short for note and message has it meet the readout or the colour key, in the room between the chips it would meet). At 360 x 640,
// 320 x 568, 568 x 320 and 640 x 360, in English, Russian and Italian, light and dark, touch.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const GAP = 4;   // the note stands at least this far from a button, CSS px
const STATE = { shapes: [{ id: 's1', kind: 'circle', c: [0, 0], r: 1, ci: 0, visible: true }],
  steps: [{ type: 'custom', params: { expr: 'z+\\frac{1}{z}', cut: 180 }, on: true }, { type: 'custom', params: { expr: 'z^4+z', cut: 180 }, on: true }],
  srcView: { cx: 0, cy: 0, s: 110 }, nextId: 50, pattern: 'checker', dc: 'cauchy' };
const measure = (src = '__cmwSteps().note') => ev(`(() => {
  // (the note's box is in the pane canvas's own px: the canvas starts after the ruler, so its rect, not #paneL's, is the origin)
  const pane = document.getElementById('canvasL').getBoundingClientRect(), n = ${src};
  if (!n) return { note: null };
  const box = [pane.left + n.x, pane.top + n.y, pane.left + n.x + n.w, pane.top + n.y + n.h];
  const btns = [...document.querySelectorAll('#paneL button, #plotL button, #toastHost .toast, #leftReadout, #leftLegend')].filter((b) => b.getClientRects().length).map((b) => { const r = b.getBoundingClientRect(); return { name: b.id || b.className, r: [r.left, r.top, r.right, r.bottom] }; })
    .filter(({ r }) => r[2] > r[0] && r[3] > r[1]);
  const hit = btns.filter(({ r }) => box[0] < r[2] + ${GAP} && box[2] > r[0] - ${GAP} && box[1] < r[3] + ${GAP} && box[3] > r[1] - ${GAP}).map(({ name, r }) => name + ' ' + r.map(Math.round).join(','));
  return { note: box.map(Math.round), centred: typeof n.tx === 'number' && Math.abs(n.tx - (n.x + n.w / 2)) <= 1, tx: n.tx, pane: [pane.left, pane.top, pane.right, pane.bottom].map(Math.round), hit, inPane: box[0] >= pane.left && box[2] <= pane.right && box[1] >= pane.top && box[3] <= pane.bottom, n: btns.length };
})()`);
for (const [w, h] of [[360, 640], [320, 568], [568, 320], [640, 360]]) {
  for (const lang of ['en', 'ru', 'it']) {
    for (const dark of [false, true]) {
      const tag = `${w} x ${h} ${lang}${dark ? ' dark' : ''}`;
      await view(w, h, dark, true);
      const ns = 'noterail' + w + lang + (dark ? 'd' : 'l') + (Date.now() % 100000);
      await load(ns, STATE);
      await go(`http://localhost:${PORT}/test.html?view=steps&ns=${ns}&lang=${lang}${dark ? '&theme=dark' : ''}`);
      await settled({ max: 30000, until: 'window.MathJax && !!window.__cmwSteps && __cmwSteps().planes.length > 1' });
      await ev(`__cmwSelect('s1'); 1`);
      await ev(`(__cmwSteps({ T: 2, go: 2, now: true }), 1)`);
      await settled({ max: 20000, until: '!__cmwSteps().moving && __cmwSteps().T === 2 && __cmwSteps().i === 2 && !!__cmwSteps().note' });
      const m = await measure();
      info[tag] = m;
      ok(`${tag}: the note is drawn`, !!m.note, m);
      if (!m.note) continue;
      ok(`${tag}: the note stands in the pane`, m.inPane, m);
      ok(`${tag}: the note's words are centred in its box`, m.centred, m);
      ok(`${tag}: the note is clear of the pane's buttons (${m.n} on screen)`, m.hit.length === 0 && m.n >= 3, m);
      // the GPU-preparing note (the page's own words, in this language) with a message standing over the plane's foot
      await ev(`__cmwToast('Colour plane: z', 'Undo'); 1`);
      await settled({ max: 10000, until: `document.documentElement.classList.contains('ph-toast-on') && !!document.querySelector('#toastHost .toast')` });
      // the plane's own note, as the page drew it before the message came, once the message has stopped moving: it has been drawn again clear of the message
      await settled({ max: 10000, until: `(() => { const r = document.querySelector('#toastHost .toast').getBoundingClientRect(), k = r.top + ',' + r.left, same = window.__toastKey === k; window.__toastKey = k; return same; })()` });
      const r = await measure();
      info[tag + ' redrawn'] = r;
      ok(`${tag}: the plane's note, drawn before the message came, is clear of the message once it stands (${r.n} on screen)`, !!r.note && r.hit.length === 0 && r.n >= 4, r);
      const g = await measure(`__cmwPaneNote('Preparing the GPU… (first time only; shaders left: {n})', { n: 19 })`);
      info[tag + ' gpu'] = g;
      ok(`${tag}: the GPU note is drawn`, !!g.note, g);
      if (g.note) {
        ok(`${tag}: the GPU note stands in the pane`, g.inPane, g);
        ok(`${tag}: the GPU note's words are centred in its box`, g.centred, g);
        ok(`${tag}: the GPU note is clear of the pane's buttons and the message (${g.n} on screen)`, g.hit.length === 0 && g.n >= 4, g);
      }
      // and the readout showing its teaching hint (the phone's first idle readout of a session, for 8 s, as the page builds it), which is wider than the readout
      const taught = await ev(`__cmwTeach('gone')`);
      ok(`${tag}: the readout shows the teaching hint`, taught, taught);
      const hint = await measure(`__cmwPaneNote('Preparing the GPU… (first time only; shaders left: {n})', { n: 19 })`);
      info[tag + ' hint'] = hint;
      // (568 x 320 has no room left between the wide readout, the colour key and the message: the note there stands in the room between those chips,
      // and the hint, which would meet it, waits until the note has gone)
      ok(`${tag}: with the teaching hint in the readout, the GPU note is clear of the pane's buttons, the readout, the colour key and the message`, !!hint.note && hint.hit.length === 0 && hint.inPane, hint);
      if (w === 568) {
        const up = await ev(`!!document.querySelector('#leftReadout .rteach')`);
        ok(`${tag}: a note that stands beside the readout withdraws the hint`, !up, up);
        for (const wide of [false, true]) {
          const t2 = tag + (wide ? ' wider font' : '');
          if (wide) await ev(`(() => { const st = document.createElement('style'); st.id = 'wideHint'; st.textContent = '#leftReadout { letter-spacing: 0.12em; }'; document.head.append(st); return 1; })()`);
          const w2 = await measure(`__cmwPaneNote('Preparing the GPU… (first time only; shaders left: {n})', { n: 19 })`);
          info[t2 + ' held'] = w2;
          ok(`${t2}: the note stands clear of the buttons, the readout, the colour key and the message while the hint waits`, !!w2.note && w2.hit.length === 0 && w2.inPane, w2);
          await ev(`__cmwTeach('fresh')`);
          const held = await ev(`({ hint: !!document.querySelector('#leftReadout .rteach'), taught: sessionStorage.getItem('cmw-probe-taught') })`);
          ok(`${t2}: the hint does not start while the note stands (no timer, not marked taught)`, !held.hint && held.taught == null, held);
          const after = await ev(`({ shown: __cmwTeach('gone'), taught: sessionStorage.getItem('cmw-probe-taught') })`);
          ok(`${t2}: the hint shows once the note has gone`, after.shown && after.taught === '1', after);
          if (wide) await ev(`(document.getElementById('wideHint').remove(), 1)`);
        }
      }
    }
  }
}
return { pass: fails.length === 0, fails, info };
