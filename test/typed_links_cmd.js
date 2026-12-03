// A formula typed into a step's field where links are slow. Every link lands LINK_MS after it began
// (test/lib/late_links.js, installed before every page this suite opens, as KHR_parallel_shader_compile on a GPU
// machine), and the page counts its links (__lateLinks.links). The slow-links path (GLR.slowLinks: ANGLE's Direct3D 11,
// which runs FXC at link time) is forced on by ?slowlinks, or off by ?slowlinks=0. The steps view opens on one custom
// step, z^2+1, and each formula is typed into its field a character at a time, CHAR_MS apart, as ci/glprof_typed.js
// types it, then committed (its change, then blur).
// - on the slow path, the links from the first keystroke until everything has landed: only the plane drawn links per
//   keystroke (its colour plot's program, once per prefix that is a new formula); the glide's prestart and the warm-up
//   wait until the edit is committed and run once, no inverse program (the warm-up at rest's) begins before the commit,
//   and the Landscape's warm-up waits until a Landscape has been drawn. A formula of a dozen characters costs at most
//   MAX_LINKS. A typing whose pause reaches the commit's wait commits that prefix: such a failure is a
//   software-renderer one (ci/browser_suites.js SOFTWARE), listed and not gated on CI;
// - on the slow path, leaving the field by a focus change alone (no change event while it has focus, as a click elsewhere
//   or Tab leaves it) commits the edit: the prestart starts at once, not when the commit's wait runs out;
// - on the slow path, no Landscape program is started for the typed formula while no Landscape has been drawn; once one
//   has been drawn (the steps view's Landscape, and back to the plane), the next edit warms the Landscape again;
// - a glide started GLIDE_AFTER_MS after the last keystroke, the field still focused (no commit: the idle wait commits
//   it): at its start the glide's programs of the typed formula are all started and linked (but for the last links
//   landing), as on the fast path, and the glide runs to its plane. The glide's programs are those svReady counts for a
//   press from the plane shown (__cmwSteps().readyNext): where the inverse pass draws its every frame on the slow path,
//   the carried meshes' programs are not among them, and start once the glide's have linked. The fast path's glide is
//   the control: on a machine too loaded for it to be ready, a failure of those rows is a software-renderer one
//   (SOFTWARE);
// - on the fast path (?slowlinks=0) the prestart and the warm-up run in the pauses of the typing (more links than on the
//   slow path), and the Landscape is warmed for the typed formula without being drawn.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the exact shard (ci/browser_shards.js).
// Prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const BASE = `http://localhost:${PORT}`;
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
// ms a link reads not complete (WARP's FXC: 0.2 to 0.5 s for a program of 13-27 KB); ms between two characters; the
// links a formula of a dozen characters may cost on the slow path; the glide's start after the last keystroke; the wait
// without a keystroke that commits a typed edit (TYPED_COMMIT_MS)
const LINK_MS = 400, CHAR_MS = 450, MAX_LINKS = 20, GLIDE_AFTER_MS = 2000, COMMIT_MS = 1000;
// the focus change's moment after the last keystroke (short of the commit's wait, past the timer the chain's edit sets for
// the prestart: its 300 ms after the edit is applied, which a costly chain puts off by up to 250 ms), and the most ms
// from it to the prestart (its prestartNames call for the typed chain: GLR.progStatus counts more than its one program
// not started). Without the commit, the prestart waits for the commit's wait: COMMIT_MS - BLUR_AFTER_MS after the focus
// change
const BLUR_AFTER_MS = 650, BLUR_START_MS = 200;
const READY_MS = 60000, QUIET_MS = 90000;
const START = 'z^2+1';
const SUM10 = 'sin(z)+cos(2z)+exp(z/3)+log(z+2)+z^5+1/(z-1)+sqrt(z)+tan(z/2)+sinh(z)+z^2*exp(-z)';
// (short: a formula of a dozen characters, which the bar of MAX_LINKS is for)
const FORMULAS = [{ label: 'z^3-2z+1', expr: 'z^3-2z+1', short: true }, { label: 'exp(sin z)', expr: 'exp(sin(z))', short: true }, { label: 'a 10-term sum', expr: SUM10 }];
const state = { shapes: [{ id: 's1', kind: 'disc', c: [0, 0], r: 0.9, ci: 0, visible: true }], steps: [{ type: 'custom', params: { expr: START, cut: 180 }, on: true }] };
const FIELD = `document.querySelector('input[data-pkey="expr"]')`;
const setField = (text, change) => `(() => { const i = ${FIELD}; if (!i) return false; i.focus(); i.value = ${JSON.stringify(text)}; i.dispatchEvent(new Event('input', { bubbles: true })); window.__tlKeyAt = performance.now();${change ? " i.dispatchEvent(new Event('change', { bubbles: true })); i.blur();" : ''} return true; })()`;
// (nothing links, the warm-up has gone through its groups, and a glide of the chain is ready)
const QUIET = '__cmwWarm().phase === "done" && GLR.pendingLinks === 0 && !GLR.compiling && __cmwSteps().ready.ready';
// the Landscape's programs started for the current chain (landTF, land, floor in any map mode) and its static one
const LAND = `GLR.landProgs().filter((s) => /^(landTF|land|floor)\\|/.test(s) && s.split(' ')[0].split('|')[1] === GLR.chainKey || /^landNrm\\|/.test(s)).map((s) => s.replace('|' + GLR.chainKey, ''))`;
// in the page: every program that begins linking is recorded, sampled every few ms: a chain's program by its name and map
// mode, an inverse program (inv, invS) by its name and its plan (the warm-up at rest links each glide's plan once, the
// whole glide's and its parts'). w.committed is set as the edit is committed: an inverse program begun before that is
// listed in early
const WATCH = `(() => {
  const w = window.__tlWatch = { seen: new Set(), list: [], early: [], committed: false };
  const look = () => { for (const p of GLR.pending()) if (!w.seen.has(p.id)) {
    w.seen.add(p.id); const f = p.id.split('|'), inv = /^invS?$/.test(f[0]);
    w.list.push(f[0] + (inv ? '|' + f[1] : f.length > 2 ? '|' + f[2] : ''));
    if (inv && !w.committed) w.early.push(f[0] + '|' + f[1]);
  } };
  w.timer = setInterval(look, 4);
  return 1;
})()`;
const UNWATCH = '(() => { const w = window.__tlWatch; clearInterval(w.timer); const by = {}; for (const n of w.list) by[n] = (by[n] || 0) + 1; return { by, early: w.early }; })()';
const loaded = 'typeof __cmwSteps === "function" && typeof __cmwWarm === "function" && !!window.GLR && GLR.ok && __cmwSteps().on';

const inj = await send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__lateLinkMs = ${LINK_MS};\n` + fs.readFileSync(path.join(DIR, '..', 'lib', 'late_links.js'), 'utf8') });
// a fresh page on the slow path (slow true) or the fast one, settled; -> whether the hook says the path is on
const open = async (slow) => {
  const ns = 'tl' + Date.now();
  await seed(ns, state);
  await go(`${BASE}/test.html?ns=${ns}&lang=en&view=steps&slowlinks${slow ? '' : '=0'}`);
  await settled({ max: READY_MS, until: loaded });
  await settled({ max: QUIET_MS, only: true, until: QUIET });
  return ev('typeof __cmwSlowLinks === "function" ? __cmwSlowLinks().on : null');
};
// the formula typed (no commit); -> { ms: from the first keystroke to the last, gap: the longest pause between two }
const typeIn = async (expr) => {
  await settled({ max: 30000, only: true, until: `!!${FIELD}` });
  await ev(setField('', false));
  const t0 = Date.now();
  let t = t0, gap = 0;
  for (let n = 1; n <= expr.length; n++) { await sleep(CHAR_MS); await ev(setField(expr.slice(0, n), false)); gap = Math.max(gap, Date.now() - t); t = Date.now(); }
  return { ms: Date.now() - t0, gap };
};
// one formula typed and committed on a settled page: { links, by (programs begun, as WATCH names them), early (inverse
// programs begun before the commit), land, ms }
const typed = async (expr) => {
  const l0 = await ev('__lateLinks.links');
  await ev(WATCH);
  const { ms, gap } = await typeIn(expr);
  await ev('window.__tlWatch.committed = true, 1');
  await ev(setField(expr, true));
  // (and the steps view's idle job done: its meshes reserve the glide's layered programs, svMeshAhead)
  const q = await settled({ max: QUIET_MS, only: true, until: `${QUIET} && (() => { const i = __cmwSvIdle(); return !i.busy && !i.mesh; })()` });
  const { by, early } = await ev(UNWATCH);
  return { links: (await ev('__lateLinks.links')) - l0, by, early, land: await ev(LAND), ms, gap, quiet: q.ok };
};
try {
  await view(1440, 900, false, false);
  logs(true);
  // the slow path: each formula typed on a fresh page
  info.slow = {};
  for (const f of FORMULAS) {
    const on = await open(true);
    ok('control: the slow path is on (?slowlinks)', on === true, on);
    const r = await typed(f.expr);
    info.slow[f.label] = r;
    // (the plane drawn follows every keystroke: its colour plot's program (color, map mode 0) links once per prefix that is
    // a new formula, and so a long formula's count grows with its length, whatever waits for the commit; every other
    // program begins once, for the formula committed, and no inverse program begins before the commit. A pause in the typing as long as the commit's wait (a machine too
    // loaded to keep the pace) commits the prefix typed, with one prestart more: the detail carries the longest pause
    // (gap) and the wait (commitMs), which ci/browser_suites.js SOFTWARE reads)
    const again = Object.keys(r.by).filter((k) => k !== 'color|m0' && r.by[k] > 1);
    ok(`slow path, ${f.label} typed: only the plane drawn links per keystroke; the prestart and the warm-up run once, for the committed formula`, r.quiet && again.length === 0 && r.early.length === 0, Object.assign({ again, commitMs: COMMIT_MS }, r));
    if (f.short) ok(`slow path, ${f.label} typed at ${CHAR_MS} ms per character: at most ${MAX_LINKS} links`, r.quiet && r.links <= MAX_LINKS, Object.assign({ commitMs: COMMIT_MS }, r));
    ok(`slow path, ${f.label} typed: no Landscape program started while no Landscape has been drawn`, r.land.length === 0, r.land);
  }
  const late = await ev('window.__lateLinks || null');
  ok('control: the links were late (links made, and status polls that found one not complete)', !!late && late.links > 0 && late.early > 0, late);
  // the slow path: the field left by a focus change alone (blur(): no change event while it has focus, as a click
  // elsewhere or Tab leaves it) BLUR_AFTER_MS after the last keystroke commits the edit: the prestart starts within
  // BLUR_START_MS of it (the warm-up's groups, which poll, may begin the same mode-1 programs, so the signal is the
  // prestart's own call). The moment is on the page's clock (after: ms from the last keystroke's input event to the blur),
  // and the same task reads the control: the prestart had not started yet (before: progStatus's total, 1 while no
  // prestartNames call has been made for the chain), so a page late enough that the commit's wait or the chain's own
  // timer had already started it fails the row instead of passing it. The detail carries the typing's longest pause
  // (gap) and commitMs, which ci/browser_suites.js SOFTWARE reads
  // (the page is given focus as a window with focus has it: without that, blur() moves focus but fires no blur or focusout)
  {
    await open(true);
    await send('Emulation.setFocusEmulationEnabled', { enabled: true });
    const { gap } = await typeIn('z^3-2z+1');
    await ev(`new Promise((done) => {
      const go = () => {
        const w = window.__tlBlur = { t0: performance.now(), first: 0 };
        w.after = Math.round(w.t0 - window.__tlKeyAt); w.before = GLR.progStatus([1]).total;
        w.timer = setInterval(() => { if (!w.first && GLR.progStatus([1]).total > 1) w.first = performance.now(); }, 4);
        ${FIELD}.blur();
        done(1);
      };
      setTimeout(go, Math.max(0, window.__tlKeyAt + ${BLUR_AFTER_MS} - performance.now()));
    })`);
    const w = await settled({ max: 10 * COMMIT_MS, only: true, until: '!!window.__tlBlur.first' });
    const r = await ev('(() => { const w = window.__tlBlur; clearInterval(w.timer); return { ms: w.first ? Math.round(w.first - w.t0) : null, after: w.after, before: w.before, focused: document.activeElement === ' + FIELD + ' }; })()');
    info.blur = Object.assign({ gap, commitMs: COMMIT_MS }, r);
    ok(`slow path, z^3-2z+1 typed: leaving the field by a focus change alone starts the prestart within ${BLUR_START_MS} ms`, r.before <= 1 && w.ok && !r.focused && r.ms != null && r.ms <= BLUR_START_MS, info.blur);
    await send('Emulation.setFocusEmulationEnabled', { enabled: false });
    await settled({ max: QUIET_MS, only: true, until: QUIET });
  }
  // the slow path: the Landscape drawn once (and back to the plane), then an edit warms it for the new formula
  {
    await open(true);
    await ev("__cmwSteps({ surf: 'land' }), 1");
    const r1 = await settled({ max: QUIET_MS, until: `__cmwSteps().main === 'land' && ${QUIET}` });
    const drawn = await ev(LAND);
    await ev("__cmwSteps({ surf: 'plane' }), 1");
    const r2 = await settled({ max: QUIET_MS, until: `__cmwSteps().main !== 'land' && ${QUIET}` });
    await ev(setField('z^3-2z+1', true));
    const r3 = await settled({ max: QUIET_MS, only: true, until: QUIET });
    const after = await ev(LAND);
    info.landOpened = { drawn, after, waits: [r1.ok, r2.ok, r3.ok] };
    ok('slow path: the Landscape drawn starts its programs', r1.ok && drawn.some((s) => /^landTF\|/.test(s)), info.landOpened);
    ok('slow path: once a Landscape has been drawn, an edit warms it for the new formula (landTF, land, floor and landNrm started)', r2.ok && r3.ok && ['landTF', 'land', 'floor', 'landNrm'].every((n) => after.some((s) => s.startsWith(n + '|'))), info.landOpened);
  }
  // a glide GLIDE_AFTER_MS after the last keystroke, the field still focused, on each path: the glide's programs at its start
  info.glide = {};
  for (const slow of [true, false]) {
    await open(slow);
    const { gap } = await typeIn('z^3-2z+1');
    await sleep(GLIDE_AFTER_MS);
    const at = await ev('(() => { const p = __cmwSteps().readyNext.parts.programs || { done: 0, total: 0, pending: 0 }; return { done: p.done, total: p.total, pending: p.pending, left: p.total - p.done - (p.pending || 0), focused: document.activeElement === ' + FIELD + ' }; })()');
    await ev('window.__tlRec0 = __cmwSteps().glide; __cmwSteps({ go: 1 }), 1');
    const g = await settled({ max: QUIET_MS, only: true, until: '!__cmwSteps().moving && __cmwSteps().x === 1 && __cmwSteps().glide !== window.__tlRec0' });
    const rec = await ev('(() => { const g = __cmwSteps().glide; return g ? { path: g.path, b: g.b, reason: g.reason || null } : null; })()');
    info.glide[slow ? 'slow' : 'fast'] = { at, glide: rec, wait: g.ok, gap };
  }
  // (measured against today's path on the same machine: the fast path's glide is the control, held to the same bound,
  // at most two programs still landing. A machine too loaded for the control to hold, or to keep the typing's pace, is
  // too slow for the links' timing: the detail carries control.ok, which ci/browser_suites.js SOFTWARE reads. The glide
  // reaching its plane has nothing to do with the 2 s: its detail carries whether the fast path's glide reached it)
  {
    const s = info.glide.slow, f = info.glide.fast;
    const control = { ok: f.gap < COMMIT_MS && s.gap < COMMIT_MS && f.at.total > 1 && f.at.left === 0 && f.at.done >= f.at.total - 2, fastGap: f.gap, slowGap: s.gap, fast: f.at };
    ok(`slow path: ${GLIDE_AFTER_MS} ms after the last keystroke, the glide's programs of the typed formula are all started`, s.at.total > 1 && s.at.left === 0, { at: s.at, control });
    ok(`slow path: the glide ${GLIDE_AFTER_MS} ms after the last keystroke finds its programs linked, as the fast path does (at most two still landing)`, s.at.done >= s.at.total - 2, { at: s.at, control });
    ok('slow path: that glide runs to its plane and draws its frames', s.wait && !!s.glide, { slow: s, fastRan: f.wait && !!f.glide });
  }
  // the fast path: the prestart and the warm-up run in the typing's pauses
  {
    const on = await open(false);
    ok('control: the fast path is on (?slowlinks=0)', on === false, on);
    const r = await typed('z^3-2z+1');
    info.fast = r;
    const slow = info.slow['z^3-2z+1'];
    ok('fast path, z^3-2z+1 typed: the prestart ran in the pauses (more links than on the slow path, and mode-1 programs begun more than once each)', r.quiet && r.links > slow.links && Object.keys(r.by).some((k) => /\|m1$/.test(k) && r.by[k] > 1), { fast: r, slow: slow.links });
    ok('fast path, z^3-2z+1 typed: the Landscape is warmed for it without being drawn', ['landTF', 'land', 'floor'].every((n) => r.land.some((s) => s.startsWith(n + '|'))), r.land);
  }
  const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
  ok('no console errors', exc.length === 0, exc.slice(0, 4));
} finally {
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: inj.identifier });
}
return { pass: fails.length === 0, fails, info };
