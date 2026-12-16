'use strict';
// node test/t_warm_prog_state.js : GLR.warmProgState (src/gl/06-warm-variants.js), the link of warmProg's program as the
// warm-up's collectors read it: 'ready' when warmProg has the linked program; 'pending' while a program asked for still links
// (a colour plot's or a static one's in the program table, an inverse one's entry from invProgram); 'none' for one never asked
// for, or one whose link failed, and with no context or a lost one. The function's text is taken from the GL source and run
// against stubs of what it reads: a page cannot catch 'pending' where links are synchronous (no KHR_parallel_shader_compile).
const { glText, fnText } = require('./src_text');

let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, info); } };

const SRC = fnText(glText(), 'warmProgState');
const make = (env) => new Function('ok', 'lost', 'warmProg', 'invArgs', 'invProgram', 'invB', 'progs', 'progId', 'colorPlotOf', 'cur',
  `${SRC}\nreturn warmProgState;`)(env.ok, env.lost, env.warmProg, env.invArgs, env.invProgram, env.invB, env.progs, env.progId, env.colorPlotOf, env.cur);
// the stubs: a program table keyed `${name}|${map mode}`, an inverse entry per state by its B class, warmProg's program for a
// ready entry
const env = (table, inv = {}, over = {}) => {
  const progs = new Map(Object.entries(table).map(([k, state]) => [k, { state, p: {} }]));
  const progId = (name, ch, map) => `${name}|${map ? map.mode : ''}`;
  const invProgram = (B) => (B in inv ? { state: inv[B], P: inv[B] === 'ready' ? {} : null } : null);
  const warmProg = (what) => {
    if (what.inv || what.mask) { const r = invProgram(what.inv ? what.inv.B : 'mask'); return r && r.state === 'ready' ? r.P : null; }
    const e = progs.get(progId(what.plot ? 'color' : what.name, null, what.plot ? what.plot.map : undefined));
    return e && e.state === 'ready' ? e.p : null;
  };
  return Object.assign({ ok: true, lost: false, warmProg, invArgs: (st) => ({ B: st.B, globe: false, extra: null }), invProgram,
    invB: () => 'mask', progs, progId, colorPlotOf: () => ({ pname: 'color' }), cur: {} }, over);
};
const plot = (mode) => ({ plot: { map: { mode } } });

const s1 = make(env({ 'color|1': 'pending', 'color|2': 'ready', 'invUp|': 'pending', 'grid|': 'error' }, { B3: 'pending', B1: 'ready', mask: 'pending' }));
check('a colour plot asked for, still linking: pending', s1(plot(1)) === 'pending');
check('a colour plot linked: ready', s1(plot(2)) === 'ready');
check('a colour plot never asked for: none', s1(plot(3)) === 'none');
check('a static program still linking (invUp): pending', s1({ name: 'invUp' }) === 'pending');
check('a static program whose link failed: none', s1({ name: 'grid' }) === 'none');
check('an inverse program still linking: pending', s1({ inv: { B: 'B3' } }) === 'pending');
check('an inverse program linked: ready', s1({ inv: { B: 'B1' } }) === 'ready');
check('an inverse program never asked for: none', s1({ inv: { B: 'B9' } }) === 'none');
check("the regions' mask's program still linking: pending", s1({ mask: 1 }) === 'pending');
check('no context: none', make(env({ 'color|1': 'pending' }, {}, { ok: false }))(plot(1)) === 'none');
check('a lost context: none', make(env({ 'color|1': 'pending' }, {}, { lost: true }))(plot(1)) === 'none');
check('nothing asked: none', s1(null) === 'none');

console.log(bad ? `t_warm_prog_state: ${bad} of ${n} failed` : `t_warm_prog_state: ${n} passed, 0 failed`);
process.exit(bad ? 1 : 0);
