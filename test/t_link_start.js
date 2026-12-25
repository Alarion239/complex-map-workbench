'use strict';
// A #cmw= link opened in a fresh page (#4028), taken from the app's text: src/app/22-start.js, storeFigure, openFigure, undoOpen and
// linkIn (src/app/20-init.js), run with stand-ins for the page, the storage and init:
//  * nothing saved: the link is decoded before init, its figure written as the saved state (cmw-opened = link, cmw-before-open = ''),
//    the hash dropped, then init runs, once, with no reload;
//  * the cases left to init's own link handling, init running with the hash still on the page and nothing written: a saved state
//    (init asks), no link, a link that does not decode, a figure that does not sanitize, storage that refuses;
//  * a page still loading runs init at DOMContentLoaded;
//  * openFigure in the open page stores the figure, keeps the one before it, and reloads; undoOpen puts back the figure before
//    it, or, with '' (a page that had none), clears the saved state; with no key it does nothing.
// Run: node test/t_link_start.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { source, fnText } = require('./src_text');
let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, typeof info === 'string' ? info : JSON.stringify(info)); } else if (process.env.V) console.log('ok  ', name); };
const APP = source('app.js');
const START = fs.readFileSync(path.join(__dirname, '../src/app/22-start.js'), 'utf8');
const linkLine = /^ *const linkIn = [^\n]*$/m.exec(APP);
check('linkIn is in the app', !!linkLine);
const CODE = `${linkLine ? linkLine[0] : ''}\n${fnText(APP, 'storeFigure', { soft: true })}\n${fnText(APP, 'openFigure')}\n${fnText(APP, 'undoOpen')}\n${START}`;

const store = (o = {}, refuse = false) => {
  const m = new Map(Object.entries(o));
  const no = () => { if (refuse) throw new Error('SecurityError'); };
  return { m, getItem: (k) => { no(); return m.has(k) ? m.get(k) : null; }, setItem: (k, v) => { no(); m.set(k, String(v)); }, removeItem: (k) => { no(); m.delete(k); } };
};
const LINK = { shapes: [{ kind: 'disc' }], steps: [{ type: 'exp' }], _run: 1 };
// one page: o.hash, o.saved (the saved state's JSON), o.decode ('ok' | 'bad'), o.sanitize (false: the figure does not read),
// o.refuse (storage throws), o.loading (readyState 'loading'), o.S (the open page's state, for writeState)
async function page(o = {}) {
  const ev = [], ls = store(o.saved != null ? { LS: o.saved } : {}, o.refuse), ss = store({}, o.refuse);
  const loc = { hash: o.hash || '', href: 'http://x/test.html' + (o.hash || ''), reload: () => ev.push('reload') };
  const listeners = {};
  const sb = {
    ev, location: loc, localStorage: ls, sessionStorage: ss, LS_KEY: 'LS', lsk: (k) => k, JSON, Promise, Error,
    document: { readyState: o.loading ? 'loading' : 'interactive', addEventListener: (t, f) => { listeners[t] = f; } },
    history: { replaceState: (a, b, url) => { loc.href = url; loc.hash = /#.*$/.exec(url) ? /#.*$/.exec(url)[0] : ''; ev.push('replace'); } },
    Params: { decodeLink: async (p) => { ev.push('decode'); if (o.decode === 'bad') throw new Error('This link is damaged.'); return JSON.parse(JSON.stringify(LINK)); } },
    sanitizeState: (st) => (o.sanitize === false ? null : Object.assign(st, { ok: true })),
    cmLoad: () => {}, dockPref: { L: false, R: true }, noRuntime: (k, v) => (k[0] === '_' ? undefined : v),
    writeState: () => (o.S ? JSON.stringify(o.S) : null),
    $t: (s) => s, sndError: () => ev.push('sndError'), toast: (s) => ev.push('toast:' + s),
    nameLeds: () => ev.push('leds'), init: () => ev.push('init:' + (loc.hash ? 'hash' : 'nohash')), figureSwap: false,
  };
  vm.createContext(sb);
  vm.runInContext(`${CODE}\n;globalThis.api = { openFigure, undoOpen, swap: () => figureSwap };`, sb);
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
  if (o.loading) { ev.push('dcl'); if (listeners.DOMContentLoaded) listeners.DOMContentLoaded(); }
  return { ev, ls: ls.m, ss: ss.m, loc, api: sb.api };
}
const HASH = '#cmw=1.abc_-';

(async () => {
  // a fresh link: decoded and stored before init, no reload
  {
    const p = await page({ hash: HASH });
    check('a fresh link: decoded, then init once, with the hash gone and no reload', p.ev.join(',') === 'leds,decode,replace,init:nohash', p.ev);
    const st = JSON.parse(p.ls.get('LS') || 'null');
    check('a fresh link: its figure is the saved state (sanitized, no run-time keys, the viewer\'s panels)', !!st && st.ok === true && !('_run' in st) && st.steps[0].type === 'exp' && st.hideLeft === false && st.hideRight === true, st);
    check('a fresh link: cmw-opened = link, cmw-before-open = \'\' (no figure before it)', p.ss.get('cmw-opened') === 'link' && p.ls.get('cmw-before-open') === '', [...p.ls, ...p.ss]);
    check('a fresh link: the page\'s save is not held (no figureSwap)', p.api.swap() === false);
  }
  // the cases left to init (its setupParams reads the hash, which is still there)
  for (const [name, o] of [
    ['a saved state', { hash: HASH, saved: '{"shapes":[],"steps":[]}' }],
    ['no link', { hash: '#x' }],
    ['a link that does not decode', { hash: HASH, decode: 'bad' }],
    ['a link whose figure does not read', { hash: HASH, sanitize: false }],
    ['storage that refuses', { hash: HASH, refuse: true }],
  ]) {
    const p = await page(o);
    const want = o.hash === HASH && !o.saved && !o.refuse ? 'leds,decode,init:hash' : `leds,init:${o.hash ? 'hash' : 'nohash'}`;
    check(`${name}: init runs with the hash as it was, nothing written`, p.ev.join(',') === want && !p.ls.has('cmw-before-open') && !p.ss.has('cmw-opened') && (p.ls.get('LS') || null) === (o.saved || null), { ev: p.ev, ls: [...p.ls] });
  }
  // a page still loading: init at DOMContentLoaded, with or without a link
  for (const hash of [HASH, '']) {
    const p = await page({ hash, loading: true });
    check(`a page still loading (${hash ? 'a link' : 'no link'}): init at DOMContentLoaded`, p.ev[p.ev.length - 1] === `init:nohash` && p.ev.indexOf('dcl') === p.ev.length - 2, p.ev);
  }
  // the open page: openFigure stores, keeps the figure before it, reloads
  {
    const p = await page({ hash: '#x', saved: '{"old":1}', S: { cur: 1 } });
    const r = p.api.openFigure(LINK, 'scene');
    check('openFigure: the figure before it kept, cmw-opened = scene, figureSwap, a reload', r === true && p.ls.get('cmw-before-open') === '{"cur":1}' && p.ss.get('cmw-opened') === 'scene' && p.api.swap() === true && p.ev[p.ev.length - 1] === 'reload', { r, ev: p.ev, ls: [...p.ls] });
    const q = await page({ hash: '#x', saved: '{"old":1}', sanitize: false });
    const r2 = q.api.openFigure(LINK, 'link');
    check('openFigure: a figure that does not read says so, no reload, nothing written', r2 === false && q.ev.includes('toast:This link does not hold a figure.') && !q.ev.includes('reload') && q.ls.get('LS') === '{"old":1}' && !q.ls.has('cmw-before-open'), { ev: q.ev });
  }
  // undoOpen
  {
    const p = await page({ saved: '{"link":1}' });
    p.ls.set('cmw-before-open', '{"mine":1}');
    p.api.undoOpen();
    check('undoOpen: the figure before it comes back, with a reload', p.ls.get('LS') === '{"mine":1}' && !p.ls.has('cmw-before-open') && p.ev.includes('reload') && p.api.swap() === true, [...p.ls]);
    const q = await page({ saved: '{"link":1}' });
    q.ls.set('cmw-before-open', '');
    q.api.undoOpen();
    check('undoOpen: \'\' (a page that had no figure) clears the saved state, so the page opens afresh', !q.ls.has('LS') && !q.ls.has('cmw-before-open') && q.ev.includes('reload'), [...q.ls]);
    const r = await page({ saved: '{"link":1}' });
    r.api.undoOpen();
    check('undoOpen: no key, nothing done', r.ls.get('LS') === '{"link":1}' && !r.ev.includes('reload'), r.ev);
  }
  console.log(bad ? `${bad} of ${n} checks failed` : `ok: ${n} checks`);
  process.exit(bad ? 1 : 0);
})();
