// The steps view's names (#435, part of #366), behind ?view=steps: on "Cayley, then cube" (w₁ = f₁(z) a Möbius map,
// w₂ = f₂(w₁) = w₁³), for the colour plane T = z, w₁ and w₂ on each of the three planes, in English and Russian:
//  - the plane's title reads "<shown plane> · phase of <the map from it into T>" ("w₁ · phase of f₂"), past T "colour of
//    T, carried", with no X and no F where the map is f₂;
//  - the probe's readout names that map ("f₂(w₁)") and reads its value on the plane under the pointer (not F of the point);
//  - the key's caption follows the same map; the last plane has one name, w₂;
//  - parked between two planes, the title names them ("z → w₁ · coloured from w₁") and the colour button is not pressed but
//    off (aria-disabled, its reason as its description): neither Enter on it nor the C key changes the colour plane, and the key
//    says the reason; parked in the Landscape, the title names the span alone ("z → w₁", #1754) and the colour button is
//    off too; with All sheets drawing more than one, the span and the sheets clause ("w₁ → w₂ · both sheets");
//  - the left panel groups the shapes by plane ("In z", "In w₁") with no X or Y, and the phone's probe hint names the map.
// A command file for a CDP daemon (test/cdp_kit README):  python3 build.py && test/<you>_cdp/q.sh test/steps_names_cmd.js
// Prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const U = `http://localhost:${PORT}`;
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const settle = async (ms = 500) => { await sleep(ms); await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))'); };
// (until: wait for one condition, polled, and say which one when it never comes true)
const { until } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'wait_kit.js'), 'utf8'))({ settled, ev, sleep, fails, max: 15000, only: true });
const txt = (sel) => ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); return e ? e.textContent.replace(/\\s+/g, ' ').trim() : null; })()`);
const num = (s) => parseFloat(String(s).replace(',', '.').replace('−', '-'));
const NUM = '(\\d+[.,]\\d+)';
// the expected title role by language and colour plane: [en, ru] per (T, plane)
const WORD = { en: { phase: 'phase of', carried: 'colour carried from', plane: 'colour plane' }, ru: { phase: 'фаза функции', carried: 'цвет, перенесённый из', plane: 'плоскость цвета' } };
// [colour plane T][plane k] -> [role kind, the map's name]
const WANT = [
  [['plane', 'z'], ['carried', 'z'], ['carried', 'z']],
  [['phase', 'f₁'], ['plane', 'w₁'], ['carried', 'w₁']],
  [['phase', 'F'], ['phase', 'f₂'], ['plane', 'w₂']],
];
const NAMES = ['z', 'w₁', 'w₂'];
// parked places: [colour plane T, x, the planes either side, role kind]
const PARKED = [[1, 0.5, 0, 1, 'col'], [1, 0.25, 0, 1, 'col'], [2, 0.5, 0, 1, 'col'], [1, 1.5, 1, 2, 'carried'], [0, 0.5, 0, 1, 'carried']];
// the colour button's reason while parked
const PARK_WHY = { en: 'Stop on a plane to colour from it', ru: 'Чтобы взять из плоскости цвет, остановитесь на ней' };
// the colour button's words while parked, and the Landscape title's role (gone while parked: the title is the span alone)
const PARK_BTN = { en: 'Colour from here', ru: 'Цвет отсюда' };
const LAND_ROLE = { en: 'landscape of', ru: 'рельеф функции' };
const BOTH = { en: 'both sheets', ru: 'оба листа' };   // the Landscape's sheets clause for √'s two sheets
const PARK_WORD = { en: { col: 'coloured from', carried: 'colour carried from' }, ru: { col: 'цвет из', carried: 'цвет, перенесённый из' } };

for (const lang of ['en', 'ru']) {
  await view(1440, 900, false);
  await nav(`${U}/test.html?ns=stepnames-${lang}-${Date.now()}&view=steps&lang=${lang}`);
  await logs();
  ok(`${lang}: the steps view is on`, await ev('typeof __cmwSteps === "function" && __cmwSteps().on'), null);
  ok(`${lang}: Cayley, then cube loads`, await ev(`__cmwExample(${exampleNames().indexOf('Cayley, then cube')})`), null);
  await settle(1000);
  // (an example just loaded is adopted at the next render, which resets T: wait for that first)
  await adopted();
  await ev('__cmwSteps({ T: 2 }); __cmwSteps({ go: 0, now: true }); 1'); await settle(1500);
  const P = await ev('__cmwP().steps.map((s) => s.type)');
  ok(`${lang}: two steps`, P.length === 2, P);
  for (let T = 0; T < 3; T++) for (let k = 0; k < 3; k++) {
    const tag = `${lang} T=${NAMES[T]} on ${NAMES[k]}`;
    await ev(`__cmwSteps({ T: ${T} }); __cmwSteps({ go: ${k}, now: true }); 1`); await settle(700);
    const s = await ev('__cmwSteps()');
    ok(`${tag}: the colour plane and the plane are as asked`, s.T === T && s.i === k, { T: s.T, i: s.i });
    const [kind, map] = WANT[T][k];
    const title = await txt('.sv-title');
    const w = WORD[lang][kind];
    // (the shown plane's name, then its role: "w₁ · phase of f₂"; the name is w₂ for the last plane too)
    const plain = (t) => t.replace(/[₀-₉]/g, (c) => String(c.charCodeAt(0) - 0x2080));
    const want = kind === 'plane' ? `${plain(NAMES[k])} · ${w}` : `${plain(NAMES[k])} · ${w} ${map}`;
    ok(`${tag}: the title reads "${want}"`, kind !== 'carried' ? title === want : !!title && title.startsWith(want), title);
    ok(`${tag}: the title names no X and no Y`, !/\bX\b|\bY\b/.test(title) && !/w₂ =|= f/.test(title), title);
    const hidden = await txt('#leftTitle');
    ok(`${tag}: the pane title agrees`, hidden !== null && hidden.includes(w) && !/\bX\b/.test(hidden), hidden);
    // the key's caption: the same map (T's plane itself: its own variable)
    ok(`${tag}: the key names the map`, s.names.key === (kind === 'phase' ? map : NAMES[k]) , s.names);
    ok(`${tag}: one name for the plane (the live label)`, s.label.includes(NAMES[k]) && (k !== 2 || !/Plane w,|Плоскость w,/.test(s.label)), s.label);
    // the probe: a point of the plane under the pointer
    const c = await ev(`(() => { const r = document.getElementById('plotL').getBoundingClientRect(); return [r.left + r.width * 0.6, r.top + r.height * 0.4]; })()`);
    await move(c[0], c[1]); await settle(300);
    const ro = await txt('#leftReadout');
    const m = new RegExp(`${NUM} ([+\u2212-]) ${NUM}i`).exec(ro || '');
    ok(`${tag}: the readout shows the point`, !!m, ro);
    if (kind === 'phase') {
      // (f₂(w₁): the value of the map into T at the point under the pointer, in the readout's own unit)
      const call = k === 0 ? `${plain(map)}(z)` : `${plain(map)}(w1)`;
      ok(`${tag}: the readout names ${call}`, plain(ro || '').includes(call), ro);
      const mod = new RegExp(`${call.replace(/[()]/g, '\\$&')} ${NUM} ∠`).exec(plain(ro || ''));
      ok(`${tag}: and reads its value`, !!mod, ro);
      if (mod && m) {
        const zr = ro.match(new RegExp(`${NUM} ([+−-]) ${NUM}i`));
        const re = num(zr[1]), im = (zr[2] === '+' ? 1 : -1) * num(zr[3]);
        let wantMod = null;
        if (k === 0 && T === 2) wantMod = await ev(`(() => { const w = __cmwEval('F', null, [[${re}, ${im}]])[0]; return w && Math.hypot(w[0], w[1]); })()`);
        else if (k === 1 && T === 2) wantMod = Math.pow(Math.hypot(re, im), 3);   // f₂ = the cube
        if (wantMod != null) ok(`${tag}: |${call}| is ${wantMod.toFixed(3)}`, Math.abs(num(mod[1]) - wantMod) <= 2e-3 * Math.max(1, wantMod), { got: mod[1], want: wantMod });
      }
    } else if (kind === 'carried') {
      // (past T the colour is carried: the readout names where the point comes from in T, or "—")
      const lab = lang === 'ru' ? 'цвет из' : 'colour from', tn = plain(NAMES[T]);
      ok(`${tag}: no pulled-back map past the colour plane`, !/f₁\(|f₂\(|F\(/.test(plain(ro || '')), ro);
      ok(`${tag}: the readout says where the colour comes from`, plain(ro || '').includes(`${lab} ${tn} `), ro);
      const sm = new RegExp(`${lab} ${tn} ([\u2212-]?\\d+[.,]\\d+) ([+\u2212-]) ${NUM}i`).exec(plain(ro || ''));
      if (T === 1 && k === 2) ok(`${tag}: the cube root is found`, !!sm, ro);
      if (sm && m) {
        const sre = num(sm[1]), sim = (sm[2] === '+' ? 1 : -1) * num(sm[3]);
        const wre = num(m[1]), wim = (m[2] === "+" ? 1 : -1) * num(m[3]);
        let back = null;
        if (T === 0 && k === 2) back = await ev(`__cmwEval('F', null, [[${sre}, ${sim}]])[0]`);   // F(source) = the point
        else if (T === 1 && k === 2) back = [sre * sre * sre - 3 * sre * sim * sim, 3 * sre * sre * sim - sim * sim * sim];   // source³
        if (back) ok(`${tag}: the source maps onto the point`, Math.hypot(back[0] - wre, back[1] - wim) <= 3e-3 * Math.max(1, Math.hypot(wre, wim)), { sm: sm[0], back, wre, wim });
      }
    }
    // (the ruler's corner: the plane's name with a real subscript, which its 18 px kept; at T no repeated map row)
    ok(`${tag}: the ruler's corner names the plane`, (await ev(`document.getElementById('cornerL').textContent + '|' + !!document.querySelector('#cornerL sub')`)) === (k === 0 ? 'z|false' : `w${k}|true`), await txt('#cornerL'));
    if (kind === 'plane') ok(`${tag}: the readout does not repeat itself at the colour plane`, !/∠/.test(ro || ''), ro);
    info[tag] = { title, ro };
  }
  // parked between two planes: the title names the span the live label names ("z → w₁ · coloured from w₁", past T
  // "colour carried from"), and the colour button is not pressed, as the place is no plane
  for (const [T, x, a, b, kind] of PARKED) {
    const tag = `${lang} T=${NAMES[T]} parked at ${x}`;
    await ev(`__cmwSteps({ T: ${T} }); __cmwSteps({ park: ${x} }); 1`);
    await until(`(() => { const s = __cmwSteps(); return s.T === ${T} && Math.abs(s.x - ${x}) < 1e-9 && !s.anim; })()`);
    await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
    const plain = (t) => t.replace(/[₀-₉]/g, (c) => String(c.charCodeAt(0) - 0x2080));
    const want = `${plain(NAMES[a])} → ${plain(NAMES[b])} · ${PARK_WORD[lang][kind]} ${NAMES[T]}`;
    const title = await txt('.sv-title'), s = await ev('__cmwSteps()');
    const pressed = await ev("(document.querySelector('.sv-cp') || { getAttribute: () => null }).getAttribute('aria-pressed')");
    const words = await txt('.sv-cp .sv-cp-t');
    info[tag] = { title, label: s.label, pressed, words, i: s.i };
    ok(`${tag}: the colour button reads "${PARK_BTN[lang]}"`, words === PARK_BTN[lang], words);
    ok(`${tag}: the live label names the span`, s.label.includes(NAMES[a]) && s.label.includes(NAMES[b]), s.label);
    ok(`${tag}: the title reads "${want}"`, title === want, title);
    ok(`${tag}: the colour button is not pressed`, pressed === 'false', pressed);
    const off = await ev("(() => { const b = document.querySelector('.sv-cp'); return b ? { dis: b.getAttribute('aria-disabled'), desc: b.getAttribute('aria-description'), tip: b.getAttribute('data-tip') } : null; })()");
    info[tag].off = off;
    ok(`${tag}: the colour button is off, with its reason`, !!off && off.dis === 'true' && off.desc === PARK_WHY[lang] && off.tip === PARK_WHY[lang], off);
    if (T === 1 && x === 0.5) {
      // (Enter on the button, then the C key with the focus off it: the colour plane stays, and the key says why)
      await ev("document.querySelector('.sv-cp').focus(); 1");
      await key('Enter');
      await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
      const afterEnter = await ev('__cmwSteps().T');
      ok(`${tag}: Enter on the colour button leaves the colour plane`, afterEnter === T, afterEnter);
      await ev("document.activeElement && document.activeElement.blur(); 1");
      await key('c');
      await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
      const afterC = await ev("({ T: __cmwSteps().T, x: __cmwSteps().x, live: [...document.querySelectorAll('[aria-live]')].map((e) => e.textContent).filter((t) => t.includes(" + JSON.stringify(PARK_WHY[lang]) + ")).length })");
      ok(`${tag}: the C key leaves the colour plane and stays parked`, afterC.T === T && Math.abs(afterC.x - x) < 1e-9, afterC);
      ok(`${tag}: the C key says why`, afterC.live >= 1, afterC);
    }
  }
  // parked in the Landscape: the title names the span alone ("z → w₁", #1754: the relief between two planes has no one
  // plane's height to name), and the colour button is off as on the plane
  {
    const tag = `${lang} Landscape, T=w₁ parked at 0.5`;
    await ev(`__cmwSteps({ T: 1 }); __cmwSteps({ go: 0, now: true }); __cmwSteps({ surf: 'land' }); 1`);
    await until("__cmwSteps().surf === 'land' && __cmwSteps().main === 'land'");
    await ev('__cmwSteps({ park: 0.5 }); 1');
    await until('(() => { const s = __cmwSteps(); return Math.abs(s.x - 0.5) < 1e-9 && !s.anim; })()');
    await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
    const title = await txt('.sv-title'), dis = await ev("document.querySelector('.sv-cp').getAttribute('aria-disabled')"), words = await txt('.sv-cp .sv-cp-t');
    info[tag] = { title, dis, words };
    ok(`${tag}: the title names the span alone ("z → w1"), without a role or its separator`, (title || '').trim() === 'z → w1' && !(title || '').includes(LAND_ROLE[lang]), title);
    ok(`${tag}: the colour button is off and reads "${PARK_BTN[lang]}"`, dis === 'true' && words === PARK_BTN[lang], { dis, words });
    await ev(`__cmwSteps({ surf: 'plane' }); __cmwSteps({ go: 0, now: true }); 1`);
    await until("__cmwSteps().surf === 'plane' && __cmwSteps().i === 0 && !__cmwSteps().moving");
  }
  // parked in the Landscape with All sheets on z → √ → Möbius, T = w₁, Im heights, halfway from w₁ to w₂, where both of
  // √'s sheets are drawn (steps_land_sheets_h): the title is the span and the sheets clause, which says how many surfaces
  // are drawn ("w₁ → w₂ · both sheets")
  {
    const tag = `${lang} Landscape, All sheets, z → √ → Möbius parked at 1.5`, ns = `stepnames-sh-${lang}-${Date.now()}`;
    await loadView('steps', ns, { shapes: [], sheets: true, srcView: { cx: 0, cy: 0, s: 90 },
      steps: [{ type: 'root', params: { n: 2 }, on: true }, { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true }] });
    await nav(`${U}/test.html?ns=${ns}&view=steps&lang=${lang}`);
    await until('typeof __cmwSteps === "function" && !!window.GLR');
    await ev(`__cmwSteps({ scope: 'all', surf: 'land', T: 1, go: 1, now: true }); 1`);
    await until("__cmwSteps().surf === 'land' && __cmwSteps().main === 'land' && __cmwSteps().i === 1");
    await ev(`(document.querySelector('#heightSeg button[data-v="im"]') || {}).click?.(), 1`);
    await ev('__cmwSteps({ park: 1.5 }); 1');
    await until('(() => { const s = __cmwSteps(); return Math.abs(s.x - 1.5) < 1e-9 && !s.anim; })()');
    await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
    const title = await txt('.sv-title');
    info[tag] = { title };
    ok(`${tag}: the title is the span and the sheets clause ("w1 → w2 · ${BOTH[lang]}"), no relief's role`, /^w ?1 → w ?2\b/.test(title || '') && (title || '').includes(BOTH[lang]) && !(title || '').includes(LAND_ROLE[lang]), title);
    await nav(`${U}/test.html?ns=stepnames-${lang}-${Date.now()}&view=steps&lang=${lang}`);
    await until('typeof __cmwSteps === "function" && __cmwSteps().on');
    ok(`${lang}: Cayley, then cube loads again`, await ev('__cmwExample(8)'), null);
    await settle(1000);
    await adopted();
  }
  // the left panel: shapes by plane, no X and no Y
  await ev(`__cmwSteps({ T: 2 }); __cmwSteps({ go: 0, now: true }); 1`); await settle(500);
  const heads = await ev(`[...document.querySelectorAll('#shapeList .shapes-sub')].map((e) => e.textContent.replace(/\\s+/g, ' ').trim())`);
  ok(`${lang}: the left panel names its planes, not X and Y`, heads.length >= 1 && heads.every((t) => !/\bX\b|\bY\b/.test(t)) && /\bz\b/.test(heads[0]), heads);
  ok(`${lang}: no "draw in Y" note`, !(await ev(`/Y/.test((document.querySelector('#shapeList .empty-note') || { textContent: '' }).textContent)`)), null);
  info[`${lang} heads`] = heads;
}

// the phone: the probe hint names the map into the colour plane (T = w₂ on z: F(z); on w₁: f₂(w₁))
for (const [lang, pw] of [['en', 390], ['ru', 390], ['en', 360], ['ru', 360]]) {
  await view(pw, 844, false, true);
  // (the chain is loaded and saved first and the page opened again: the hint is on screen for 8 s from the phone's first idle
  // readout, and what is read, two planes drawn, comes soon after the page is ready)
  const url = `${U}/test.html?ns=stepnames-ph-${lang}-${Date.now()}&view=steps&lang=${lang}`, key = /ns=([^&]+)/.exec(url)[1];
  await nav(url);
  await until('!!window.__cmwSteps && !!window.__cmwExample && !!window.Phone');
  await ev(`__cmwExample(${exampleNames().indexOf('Cayley, then cube')})`);
  await until(`(() => { try { return JSON.parse(localStorage.getItem('complex-map-workbench-v1:${key}')).steps.length >= 2; } catch (e) { return false; } })()`);
  // (the hint shows once a session, and never after a first probe: both memories cleared)
  await ev(`(() => { try { sessionStorage.removeItem('cmw-probe-taught'); localStorage.removeItem('cmw-probe-learned'); } catch (e) { /* */ } return 1; })()`);
  await nav(url);
  await until('!!window.__cmwSteps && !!window.Phone && Phone._state().on && __cmwSteps().planes.length >= 2 && !!document.querySelector(\'#leftReadout .rteach\')');
  ok(`${lang} ${pw} phone: the phone layout`, await ev('!!Phone._state().on'), null);
  const hint = async (k, re) => {
    await ev(`__cmwSteps({ T: 2 }); __cmwSteps({ go: ${k}, now: true }); 1`);
    await until(`__cmwSteps().i === ${k} && /${re}/.test((document.querySelector('#leftReadout .rteach') || { textContent: '' }).textContent)`);
    return txt('#leftReadout .rteach');
  };
  const h0 = await hint(0, 'F\\(z\\)'), h1 = await hint(1, 'f₂\\(w₁\\)');
  ok(`${lang} ${pw} phone: the hint on z names F(z)`, h0 !== null && /F\(z\)/.test(h0), h0);
  ok(`${lang} ${pw} phone: the hint on w₁ names f₂(w₁)`, h1 !== null && /f₂\(w₁\)/.test(h1), h1);
  // (the hint wraps inside its chip, and the probing readout is two lines, none of them cut)
  ok(`${lang} ${pw} phone: the hint is not wider than its chip`, await ev(`(() => { const h = document.querySelector('#leftReadout .rteach'); const c = document.getElementById('leftReadout'); return !h || (h.getBoundingClientRect().right <= c.getBoundingClientRect().right + 1); })()`), null);
  await ev(`__cmwSteps({ T: 2 }); __cmwSteps({ go: 1, now: true }); 1`); await settle(700);
  const pc = await ev(`(() => { const r = document.getElementById('plotL').getBoundingClientRect(); return [r.left + r.width * 0.6, r.top + r.height * 0.4]; })()`);
  await move(pc[0], pc[1]); await settle(300);
  const cut = await ev(`(() => { const l = [...document.querySelectorAll('#leftReadout > .rln')]; return { n: l.length, cut: l.filter((e) => { const rg = document.createRange(); rg.selectNodeContents(e); return rg.getBoundingClientRect().width > e.getBoundingClientRect().width + 1; }).length, text: document.getElementById('leftReadout').textContent }; })()`);
  ok(`${lang} ${pw} phone: the probing readout is two lines, none cut`, cut.n === 2 && cut.cut === 0, cut);
  info[`${lang} ${pw} phone`] = { h0, h1, cut };
  // parked between two planes, the colour button is off: on a phone a long-press on it shows its tip, the reason (a sighted
  // touch user's only way to it), and the release leaves the colour plane as it was
  if (pw === 360) {
    await ev('__cmwSteps({ T: 1 }); __cmwSteps({ park: 0.5 }); 1'); await settle(700);
    const p = await ev(`(() => { const b = [...document.querySelectorAll('.sv-cp')].find((e) => e.getClientRects().length); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, off: b.getAttribute('aria-disabled') }; })()`);
    let tip = null;
    if (p) {
      await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 1 }] });
      await sleep(750);
      tip = await ev(`(() => { const t = document.getElementById('tip'); return t && t.getClientRects().length && getComputedStyle(t).visibility !== 'hidden' && getComputedStyle(t).opacity !== '0' ? t.textContent : null; })()`);
      await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await settle(400);
    }
    const st = await ev('(() => { const s = __cmwSteps(); return { T: s.T, x: s.x }; })()');
    info[`${lang} ${pw} phone, parked`] = { p, tip, st };
    ok(`${lang} ${pw} phone: parked at 0.5, a long-press on the off colour button shows its reason ("${PARK_WHY[lang]}")`, !!p && p.off === 'true' && (tip || '').includes(PARK_WHY[lang]), { p, tip });
    ok(`${lang} ${pw} phone: parked at 0.5, the long-press's release leaves the colour plane and the thread where they were`, st.T === 1 && Math.abs(st.x - 0.5) < 1e-9, st);
  }
}
// the Landscape's title carries the sheets clause when All sheets is on, as the classic title and the caption do
const SHEETS = [
  ['en', [{ type: 'root', params: { n: 2, cut: 180 } }], /, both sheets$/],
  ['en', [{ type: 'root', params: { n: 3, cut: 180 } }], /, all 3 sheets$/],
  ['ru', [{ type: 'root', params: { n: 2, cut: 180 } }], /, оба листа$/],
  ['it', [{ type: 'root', params: { n: 2, cut: 180 } }], /, entrambi i fogli$/],
];
for (const [lang, steps, want] of SHEETS) {
  await view(1440, 900, false);
  const ns = `stepsheets-${lang}-${steps[0].params.n}-${Date.now()}`;
  await nav(`${U}/gl-helpers.html`);
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify({ v3: true, v4: true, nextId: 50, focus: 0, steps, sheets: true, height: 'im', shapes: [{ id: 's1', kind: 'disc', c: [0.3, 0.2], r: 1, ci: 0, visible: true }] }))}); 1`);
  await nav(`${U}/test.html?ns=${ns}&view=steps&lang=${lang}`);
  for (let i = 0; i < 80 && !(await ev('typeof __cmwSteps === "function" && __cmwSteps().on')); i++) await sleep(250);
  await ev(`__cmwSteps({ T: 1 }); __cmwSteps({ go: 0, now: true }); __cmwSteps({ surf: 'land' }); 1`);
  for (let i = 0; i < 40 && !(await ev(`__cmwSteps().main === 'land' && /sheets|листа|fogli/.test(document.querySelector('.sv-title').textContent)`)); i++) await sleep(250);
  const t = await txt('.sv-title');
  const st = await ev('(() => { const s = __cmwSteps(); return { surf: s.surf, main: s.main, T: s.T, i: s.i, planes: s.planes }; })()');
  ok(`${lang} ${steps[0].params.n} sheets: the steps view's Landscape title says which sheets`, want.test(t || ''), { t, st });
}

const errs = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource|favicon/.test(x.m || ''));
ok('no page errors', errs.length === 0, errs.slice(0, 3));
return { pass: fails.length === 0, fails, info };
