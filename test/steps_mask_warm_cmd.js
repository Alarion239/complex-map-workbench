// The regions' mask frame's pipeline variants (#3668): under Inside regions the first picture's mask frame draws the colour programs and
// the graph paper with the colour alone written, and the regions' mask's program with the alpha alone, and a renderer that makes a draw's
// machine code at its first use in a state holds that frame's copy to the pane for each (~1 s on lavapipe). The job that links the mask's
// program makes them first, one at a time, each submitted once the GPU has run the one before (GLR.warmVariant), and the gauge is not full
// until the last one has:
// - while a variant's fence is held (GLR.warmVariant stubbed to resolve when told), every link has landed (no program pending) and the
//   gauge is not full, its inverse part counting the warm (first);
// - the variants are asked for before the warm-up draw of the mask's program (warmInverse), which a program warmed in a state leaves out
//   (no 1111 draw of it before the gauge is full);
// - released, the gauge fills, and the variants asked for were the grid's (colour alone, no blend) and the mask's (alpha alone, blend).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
await view(1200, 800, false, false);
await go(`http://localhost:${PORT}/test.html?glprof&ns=mw${Date.now()}&lang=en&view=steps`);
await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!window.GLR && !!GLR.warmVariant && !!GLR.warmInverse` });
// (the variants held: each GLR.warmVariant call is noted with its state and resolves when released; every warmInverse call is noted in the
// same sequence)
await ev(`(() => {
  const wv = GLR.warmVariant, wi = GLR.warmInverse, M = window.__mw = { seq: [], held: [], hold: true };
  const mk = (m) => (m ? m.map((x) => (x ? 1 : 0)).join('') : '1111');
  GLR.warmVariant = (prog, st) => {
    M.seq.push('variant ' + mk(st && st.mask) + (st && st.blend === false ? ' -' : ' B'));
    return M.hold ? new Promise((res) => M.held.push(() => res(wv(prog, st)))) : wv(prog, st);
  };
  GLR.warmInverse = (...a) => { M.seq.push('warmInverse'); return wi(...a); };
  return 1;
})()`);
await settled({ max: 240000, until: '__mw.held.length > 0' });
// (every link landed and the first variant still held: a short rest for any other link to begin)
await settled({ max: 60000, until: 'GLR.pendingLinks === 0' });
await sleep(1500);   // (a negative: the gauge stays not full over a rest, with no event to wait for)
const held = await ev(`(() => { const r = __cmwSteps().ready, p = (r.parts || {}).inverse || {}; return { ready: r.ready, pending: GLR.pendingLinks, held: __mw.held.length, first: p.first || 0, seq: __mw.seq.slice() }; })()`);
info.held = held;
ok('a variant of the mask frame is held, no program pending', held.held > 0 && held.pending === 0, held);
ok('the gauge is not full while it is held', held.ready === false, held);
ok('the gauge\'s inverse part counts the warm', held.first === 1, held);
const firstV = held.seq.findIndex((x) => x.startsWith('variant'));
ok('no warm-up draw (warmInverse) after the first variant while it is held: the variants come first', firstV >= 0 && held.seq.slice(firstV).every((x) => x.startsWith('variant')), held.seq);
// released one at a time as they are asked for, the gauge fills
await ev('__mw.hold = false; 1');
await settled({ max: 240000, until: '(__mw.held.splice(0).forEach((f) => f()), __cmwSteps().ready.ready && GLR.pendingLinks === 0)' });
const done = await ev(`({ ready: __cmwSteps().ready.ready, seq: __mw.seq.slice() })`);
info.done = done;
const vs = done.seq.filter((x) => x.startsWith('variant'));
ok('the gauge is full once the variants ran', done.ready === true, done);
ok('the colour-alone grid variant and the alpha-alone mask variant were asked for', vs.includes('variant 1110 -') && vs.includes('variant 0001 B'), vs);
// not held: a sample every 25 ms from the page's start, [gauge full, variants asked, variants whose fence ran]; the gauge is never full with
// a variant asked and its fence not run, nor before the variants were asked for once the mask's program has linked
await go(`http://localhost:${PORT}/test.html?glprof&ns=mw2${Date.now()}&lang=en&view=steps`);
await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!window.GLR && !!GLR.warmVariant` });
await ev(`(() => {
  const wv = GLR.warmVariant, M = window.__mv = { asked: 0, ran: 0, s: [] };
  GLR.warmVariant = (prog, st) => { M.asked++; const p = wv(prog, st); return Promise.resolve(p).then((r) => { M.ran++; return r; }); };
  const tick = () => { try { M.s.push([__cmwSteps().ready.ready, M.asked, M.ran]); } catch (e) { /* (before the view's state) */ } };
  window.__mvT = setInterval(tick, 25); window.__mvTick = tick; return 1;
})()`);
await settled({ max: 240000, until: '__cmwSteps().ready.ready && !__cmwSteps().moving' });
const sm = (await ev('(clearInterval(window.__mvT), window.__mvTick(), window.__mv)')) || { s: [], asked: 0, ran: 0 };
info.samples = { n: sm.s.length, asked: sm.asked, ran: sm.ran };
const full = sm.s.filter((x) => x[0] === true);
ok('variants of the mask frame were asked for before the gauge was first full', sm.asked >= 2 && full.length > 0 && full[0][1] >= 2, info.samples);
ok('every sample with the gauge full had all the variants asked for run (no fence pending)', full.length > 0 && full.every((x) => x[1] === x[2]), full.slice(0, 3));
return { pass: fails.length === 0, fails, info };
