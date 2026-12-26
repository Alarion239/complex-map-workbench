// What a plane draws only on its canvas, said to a screen reader in the plane's description (the canvas's
// aria-describedby names a hidden span): the marked preimages of a later plane's point (#1770) and the cuts (#4171).
// The marked preimages: the plane draws at most four of them (p₍1₎ … p₍4₎) and "+n more" for the rest, on the canvas
// only; the description says the same count in words: "Marked preimages of p: 4 of 5".
// The steps view, z⁵ with the point p = 0.5 + 0.3i on w₁, whose five preimages on z lie on the circle |z| = 0.887:
//  - at the default camera all five are in the window: four marked, "+1 more" drawn, and the description says 4 of 5;
//  - zoomed in on one of them (2000 px a unit), one is in the window: "+4 more" drawn, the description says 1 of 5
//    (the count follows the window, as the label does);
//  - with the camera far from them, none is in the window: no label, and the description says nothing of p;
//  - in English, Russian and Italian, each in the words of its own table (the Russian sets the point's name in «»);
//  - z⁵ has no cut: at each camera the description says nothing of cuts (CUT_WORDS).
// The cuts: the description names the cuts the plane draws in its view, each by its branch point and direction, or by its
// path (a ray from 0 along a half-axis), when there are at most three and each is a straight ray of the plane; otherwise
// it counts them. In English, Russian and Italian (SAID_CUTS: the decimal comma of the degrees in Russian and Italian):
//  - the gallery's Newton's map for z³ − 1 repeated ×3 (test/lib/parked_kit.js), parked on plane 1, Inside regions: the
//    Repeat chain's two forced cuts, named "from ω outward at 120°; from ω² outward at 240°", as many as the forced cuts
//    the plane lists (__cmwCutCurves().rept, test/steps_rept_cuts_cmd.js);
//  - a declared cut, √z with its cut at 22.5°, on plane z: "from 0 outward at 22.5°";
// and in English:
//  - √z with its cut at 180°, on plane z: by its path, "along the negative real axis";
//  - √z's cut on plane w₁, where its two banks are the image rays at 90° and 270°, not one ray: counted, "1 branch cut.";
//  - only the cuts drawn in the view: the gallery ×3 with plane 1's camera at FAR (the forced cuts run off the view):
//    the description says nothing of cuts while the plane still lists its two forced cuts (control);
//  - a glide frame follows the frame's cuts: the gallery ×3 at rail position GLIDE_FOUR (a REPT frame with a head, which
//    draws four forced cuts: steps_rept_cuts' glide rows) says "4 branch cuts." and lists four; at GLIDE_NONE (the
//    first copy, no REPT frame) it says nothing of cuts and lists none; the words are read with the plane, never
//    announced: no live region (aria-live, or role status, alert or log) holds them, control: the description does.
// Must-fail: on the base (no 'cuts' part) every row that expects cut words fails. By hand (once each, 2026-12-26):
// cutInView answering true for any polyline fails the FAR row (the description names the two forced cuts off the view);
// paneSays keeping the frame before's 'cuts' part fails the FAR row and the GLIDE_NONE row (it says "4 branch cuts.");
// the description's span made a live region (aria-live polite in srSay) fails the announcement row. The z⁵ rows' guard
// rests on how the code is built: a chain with no cut draws none, so it records none.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const LOAD_MS = 40000, READY_MS = 60000;
const fails = [], info = {};
const ok = (name, pass, got) => { if (!pass) fails.push({ name, got }); };
const P = [0.5, 0.3];
const ROOT = (() => { const r = Math.pow(Math.hypot(P[0], P[1]), 1 / 5), a = Math.atan2(P[1], P[0]) / 5; return [r * Math.cos(a), r * Math.sin(a)]; })();
const STEPS = [{ type: 'pown', params: { n: 5 }, on: true }];
const POINT = { id: 'p1', kind: 'point', p: P, stage: 1, label: 'p', ci: 2 };
const SAID = {
  en: (k, n) => `Marked preimages of p: ${k} of ${n}.`,
  ru: (k, n) => `Отмеченные прообразы точки «p»: ${k} из ${n}.`,
  it: (k, n) => `Controimmagini segnate di p: ${k} su ${n}.`,
};
const MORE = { en: (n) => `+${n} more`, ru: (n) => `ещё ${n}`, it: (n) => `altri ${n}` };
const CAMS = [{ tag: 'default camera', s: 90, at: [0, 0], k: 4 }, { tag: 'zoomed in on one', s: 2000, at: ROOT, k: 1 }, { tag: 'far from them', s: 90, at: [40, 40], k: 0 }];
const SAID_CUTS = {
  en: { forced: 'Branch cuts: from ω outward at 120°; from ω² outward at 240°.', ray: 'Branch cut: from 0 outward at 22.5°.' },
  ru: { forced: 'Разрезы: от ω наружу под углом 120°; от ω² наружу под углом 240°.', ray: 'Разрез: от 0 наружу под углом 22,5°.' },
  it: { forced: 'Tagli: da ω verso l\'esterno a 120°; da ω² verso l\'esterno a 240°.', ray: 'Taglio: da 0 verso l\'esterno a 22,5°.' },
};
const CUT_WORDS = /branch cut|разрез|tagli/i;
const ROOT_CUT = (cut) => [{ type: 'root', params: { n: 2, cut, k: 0 }, on: true }];
const FAR = { cx: 40, cy: 0, s: 90 };   // plane 1's camera off the forced cuts (rays from ω and ω² at 120° and 240°)
const GLIDE_FOUR = 0.55, GLIDE_NONE = 0.2;
const until = (expr, max = READY_MS) => settled({ until: expr, max });
const frames = () => ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
const { PARKED_DRAWN, loadGallery, parkInside } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'parked_kit.js'), 'utf8'))({ ev, settled, exampleNames });
// the steps view of a saved state in lang, at plane 0
const openState = async (lang, st, tag) => {
  const ns = `premore-${tag}-${lang}-${Date.now()}`;
  await view(1440, 900, false, false);
  await nav(`http://localhost:${PORT}/gl-helpers.html`);
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(Object.assign({ v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0 }, st)))}); 1`);
  await nav(`http://localhost:${PORT}/test.html?ns=${ns}&lang=${lang}&view=steps`);
  await until(`typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane') && __cmwSteps().planes.length === ${st.steps.length + 1}`, LOAD_MS);
  await until('__cmwSteps().ready.ready && __cmwSteps().i === 0');
};
const open = (lang, cam) => openState(lang, { shapes: [POINT], steps: STEPS, srcView: { cx: cam.at[0], cy: cam.at[1], s: cam.s } }, cam.s);
// the gallery repeated ×3 in lang, parked on plane 1 Inside regions
const gallery = async (lang) => {
  await view(1440, 900, false, false);
  await nav(`http://localhost:${PORT}/test.html?view=steps&ns=premore-g-${lang}-${Date.now()}&lang=${lang}`);
  await until('typeof __cmwExample === "function" && typeof __cmwSteps === "function" && !!window.GLR', LOAD_MS);
  await loadGallery(READY_MS);
  await ev('__cmwRepeat(1, 3); 1'); await settled({ max: READY_MS, panes: false });
  await parkInside(READY_MS);
  const st = await until(PARKED_DRAWN);
  ok(`${lang}: the gallery ×3 parked plane is drawn`, st.ok, st);
};
// the plane's description, and the "+n more" the placer drew; once the preimages are solved (a label drawn, or the window
// holding none of them)
const said = () => ev(`(() => { const c = document.getElementById('overlayL'), id = c && c.getAttribute('aria-describedby'), e = id && document.getElementById(id); return e ? e.textContent : ''; })()`);
const read = async (lang, cam) => {
  const more = /^(\+\d+ more|ещё \d+|altri \d+)$/;
  await until(cam.k ? `(__cmwLabelsPlaced() || []).some((q) => ${more}.test(q.text))` : 'true');
  await frames();
  return { said: await said(), more: (await ev('__cmwLabelsPlaced()')).filter((q) => more.test(q.text)).map((q) => q.text) };
};
// the description once the plane is drawn (drawn: a page condition), and the forced cuts the plane lists
const readCuts = async (drawn = PARKED_DRAWN) => {
  await until(drawn); await frames();
  return { said: await said(), forced: await ev('__cmwCutCurves().filter((c) => c.rept).length') };
};
for (const lang of ['en', 'ru', 'it']) for (const cam of CAMS) {
  const tag = `${lang}, ${cam.tag}`;
  await open(lang, cam);
  const r = await read(lang, cam);
  info[tag] = r;
  if (cam.k) {
    ok(`${tag}: the plane draws "${MORE[lang](5 - cam.k)}"`, r.more.length === 1 && r.more[0] === MORE[lang](5 - cam.k), r.more);
    ok(`${tag}: the plane's description says "${SAID[lang](cam.k, 5)}"`, r.said.includes(SAID[lang](cam.k, 5)), r.said);
  } else {
    ok(`${tag}: no "+n more" is drawn`, !r.more.length, r.more);
    ok(`${tag}: the description says nothing of p`, !/\bp\b/.test(r.said), r.said);
  }
  ok(`${tag}: z⁵ (no cut): the description says nothing of cuts`, !CUT_WORDS.test(r.said), r.said);
}
// the cuts
for (const lang of ['en', 'ru', 'it']) {
  await gallery(lang);
  const g = await readCuts();
  info[`${lang}, gallery ×3`] = g;
  ok(`${lang}: gallery ×3: the description names the two forced cuts: "${SAID_CUTS[lang].forced}"`, g.said.includes(SAID_CUTS[lang].forced), g.said);
  ok(`${lang}: gallery ×3: the plane lists as many forced cuts as the description names (2)`, g.forced === 2, g.forced);
  await openState(lang, { shapes: [], steps: ROOT_CUT(22.5), srcView: { cx: 0, cy: 0, s: 90 } }, 'ray'); await frames();
  const r = await said();
  info[`${lang}, √z cut 22.5°`] = r;
  ok(`${lang}: √z with its cut at 22.5°, plane z: the description names it: "${SAID_CUTS[lang].ray}"`, r.includes(SAID_CUTS[lang].ray), r);
}
{
  await openState('en', { shapes: [], steps: ROOT_CUT(180), srcView: { cx: 0, cy: 0, s: 90 } }, 'axis'); await frames();
  const z = await said();
  ok('√z with its cut at 180°, plane z: the description names its path: "Branch cut: along the negative real axis."', z.includes('Branch cut: along the negative real axis.'), z);
  await ev('__cmwSteps({ go: 1, now: true }); 1');
  await until('!__cmwSteps().anim && !__cmwSteps().play && __cmwSteps().i === 1 && __cmwSteps().ready.ready'); await frames();
  const w = await said();
  info['√z cut 180°'] = { z, w };
  ok('√z, plane w₁ (the cut\'s banks on two rays): the description counts it: "1 branch cut."', w.includes('1 branch cut.') && (w.match(new RegExp(CUT_WORDS.source, 'gi')) || []).length === 1, w);
}
{
  await gallery('en');
  await ev(`__cmwSet('srcView', ${JSON.stringify(FAR)}); 1`);
  const f = await readCuts(`${PARKED_DRAWN} && Math.abs(__cmwSteps().win[0] - ${FAR.cx}) < 1e-9`);
  info['gallery ×3, far'] = f;
  ok('control: gallery ×3 with the camera off the forced cuts: the plane lists its two forced cuts', f.forced === 2, f.forced);
  ok('gallery ×3 with the camera off the forced cuts: the description says nothing of cuts', !CUT_WORDS.test(f.said), f.said);
}
{
  await gallery('en');
  const live = () => ev(`[...document.querySelectorAll('[aria-live], [role=status], [role=alert], [role=log]')].map((e) => e.textContent).join(' | ')`);
  for (const u of [GLIDE_FOUR, GLIDE_NONE]) {
    await ev(`__cmwSteps({ x: ${u} }); 1`);
    const r = await readCuts(`(() => { const g = __cmwSteps().glide; return !!g && Math.abs(g.u - ${u}) < 1e-6 && !(__cmwPaneStatus('L') || { pending: true }).pending; })()`);
    const ops = await ev('(() => { const g = __cmwSteps().glide; return g && g.ops; })()'), heard = await live();
    const tag = `glide u ${u}`;
    info[tag] = Object.assign({ ops, live: heard }, r);
    if (u === GLIDE_FOUR) {
      ok(`${tag} (a REPT frame): the description counts the frame's four forced cuts: "4 branch cuts."`, JSON.stringify(ops) === '["REPT"]' && r.forced === 4 && r.said.includes('4 branch cuts.'), info[tag]);
      ok(`control: ${tag}: the description holds cut words`, CUT_WORDS.test(r.said), r.said);
    } else ok(`${tag} (no REPT frame): no forced cut, and the description says nothing of cuts`, r.forced === 0 && !CUT_WORDS.test(r.said), info[tag]);
    ok(`${tag}: no live region announces the cuts`, !CUT_WORDS.test(heard), heard);
  }
}
// (standards-ok: the steps view only, #998: its en rows at the same camera are the ones above)
const errs = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource|favicon/.test(x.m || ''));
ok('no errors in the console', errs.length === 0, errs.slice(0, 5));
return { pass: fails.length === 0, fails, info };
