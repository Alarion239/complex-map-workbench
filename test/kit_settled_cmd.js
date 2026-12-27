// H.settled's `only` option and its `at` answer (test/cdp_kit/cdpd.js): the suites that wait for one condition use them.
//   - a condition that comes: ok, at = the ms it took (>= 0, and the same as ms);
//   - a condition that never comes: not ok, at = -1, after about its max, and the suite's log says so;
//   - a condition that throws is not met: at = -1;
//   - `only` asks nothing of the page's quiet: with a finite animation still running it answers at once, where the plain
//     settled() waits for the animation to end.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
await go(`http://localhost:${PORT}/test.html`);
const yes = await settled({ until: 'document.readyState === "complete"', max: 3000, only: true });
ok('a condition that comes: ok, at is the wait', yes.ok && yes.at >= 0 && yes.at === yes.ms, yes);
const t0 = Date.now();
const never = await settled({ until: 'false', max: 600, only: true });
const took = Date.now() - t0;
ok('a condition that never comes: not ok, at is -1', !never.ok && never.at === -1, never);
ok('... after about its max', took >= 600 && took < 3000, took);
const boom = await settled({ until: 'throw new Error("x")', max: 400, only: true });
ok('a condition that throws is not met: at is -1', !boom.ok && boom.at === -1, boom);
await ev(`window.__anim = document.body.animate([{ opacity: 1 }, { opacity: 1 }], { duration: 2500 }), true`);
const quick = await settled({ until: 'true', max: 5000, only: true });
ok('only: a running finite animation does not hold it', quick.ok && quick.ms < 1000, quick);
const plain = await settled({ until: 'true', max: 5000, panes: false });
ok('(plain settled waits for the animation to end)', plain.ok && plain.ms >= 1000, plain);
// a wait that runs out on a running finite animation names it (its id or name, target, duration, iterations and currentTime), in the
// answer's anims and in the fault's text, so the next sighting says which animation outlasted the cap
await ev(`window.__seeded = document.body.animate([{ opacity: 1 }, { opacity: 1 }], { duration: 6000, id: 'seeded-anim' }), true`);
faults(true);
const outran = await settled({ until: 'true', max: 500, panes: false });
const named = (outran.anims || [])[0] || {};
ok('a wait that ran out on a running animation is not ok and says one animation(s) is busy', !outran.ok && outran.busy.length === 1 && /^1 animation\(s\)$/.test(outran.busy[0]), outran);
ok('... its anims name the animation: id, target, duration, iterations, currentTime', named.id === 'seeded-anim' && named.target === 'body' && named.duration === 6000 && named.iterations === 1 && named.currentTime >= 400 && named.currentTime < 6000, outran);
await ev('window.__seeded.cancel(), 1');
const calmNow = await settled({ until: 'true', max: 3000, panes: false });
ok('(control: a wait with no running animation has no anims)', calmNow.ok && calmNow.anims === undefined, calmNow);
// the fault text, from an unread outrun
await ev(`window.__seeded = document.body.animate([{ opacity: 1 }, { opacity: 1 }], { duration: 6000, id: 'seeded-anim' }), true`);
faults(true);
await settled({ until: 'true', max: 500, panes: false });
const fl = faults();
ok('an unread wait that ran out on an animation lists it in the fault text', fl.length === 1 && /running: \[\{"name":"seeded-anim".*"target":"body"/.test(fl[0]), fl);
faults(true);
await ev('window.__seeded.cancel(), 1');
// a document that is still loading LOAD_GRACE_MS after its DOMContentLoaded, with the app up, waits on a request nothing answers
// (here the CDN's, MathJax at cdn.jsdelivr.net, paused as on a network that hangs where it would refuse; then the Google Fonts
// sheet): plain settled goes on the page's own state and says what hangs (hung), where it once waited its whole max on `loading`
const GRACE = LOAD_GRACE_MS, HUNG_MAX_MS = 12000;
const hangingPage = async (what) => {
  await go(`http://localhost:${PORT}/test.html?ns=kitset${what}${Date.now()}`, 2000);
  const up = await settled({ only: true, max: 30000, until: "typeof window.__cmwPaneStatus === 'function'" });
  return { up: up.ok, state: await ev('document.readyState') };
};
const sinceDcl = (hung) => { const m = /still \w+ (\d+) ms after DOMContentLoaded/.exec(hung || ''); return m ? +m[1] : -1; };
await holdCdn(true);
const cdn = await hangingPage('cdn');
const cdnQuiet = await settled({ max: HUNG_MAX_MS });
info.cdn = Object.assign(cdn, { quiet: cdnQuiet });
ok('(control: with the CDN paused the app starts and its document stays loading)', cdn.up && cdn.state !== 'complete', info.cdn);
ok('a document held by a paused CDN: settled answers ok on the page\'s own state, within its max', cdnQuiet.ok && cdnQuiet.ms < HUNG_MAX_MS, cdnQuiet);
ok('... its hung names the unanswered request and the wait outlasted the grace', /unanswered: .*cdn\.jsdelivr\.net/.test(cdnQuiet.hung || '') && sinceDcl(cdnQuiet.hung) > GRACE, cdnQuiet);
await holdCdn(false);
await holdSheet(60000);
const sheet = await hangingPage('sheet');
const sheetQuiet = await settled({ max: HUNG_MAX_MS });
info.sheet = Object.assign(sheet, { quiet: sheetQuiet });
ok('(control: with the Google Fonts sheet held the app starts and its document stays loading)', sheet.up && sheet.state !== 'complete', info.sheet);
ok('a document held by an unanswered sheet: settled answers ok on the page\'s own state, naming it', sheetQuiet.ok && /unanswered: .*fonts\.googleapis\.com/.test(sheetQuiet.hung || '') && sinceDcl(sheetQuiet.hung) > GRACE, sheetQuiet);
// (control: the page's own state still decides: past the grace, a condition that never comes is the one that is busy, not `loading`)
const stillOn = await settled({ until: 'false', max: 600 });
ok('control: past the grace, a condition that never comes fails the wait, as `until`, not as `loading`', !stillOn.ok && stillOn.busy.length === 1 && stillOn.busy[0] === 'until', stillOn);
await holdSheet(0);
// (control: a document whose body stops arriving has no DOMContentLoaded and no hooks: it is `loading` to the end of the wait)
const { serveDist: serve } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'dist_server.js'), 'utf8'))({ http, fs, path, DIR });
const srv = await serve(() => true, { partial: 1 << 20 });
let stopped;
try {
  await go(srv.origin + '/test.html?ns=kitsetstop' + Date.now(), 2000);
  stopped = await settled({ max: 1500 });
} finally { srv.closeAllConnections(); srv.close(); }
info.stopped = stopped;
ok('control: a document whose body stops arriving is `loading` for the whole wait, with no hung', !stopped.ok && stopped.busy.includes('loading') && stopped.hung === undefined, stopped);
// (control: a page that loads has no hung)
await go(`http://localhost:${PORT}/test.html`);
const normal = await settled({});
ok('control: a page that loads settles with no hung', normal.ok && normal.hung === undefined, normal);
// a document that is `interactive` past DOMContentLoaded + LOAD_GRACE_MS while every request has answered is a slow machine's, not a hung request's (a
// slowed CPU holds link_standin_slow's document there for seconds): settled waits for the load, as it does for any document that loads. A slowed CPU shows
// it only by the timing of the wait's first look, which a busy main thread delays until the load is over, so the row pins the document's readyState
const pinNs = 'kitsetpin' + Date.now();
await go(`http://localhost:${PORT}/test.html?ns=${pinNs}`);
await settled({ only: true, max: 60000, until: `typeof window.__cmwPaneStatus === 'function' && performance.now() - performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd > ${GRACE}` });
await ev(`Object.defineProperty(document, 'readyState', { configurable: true, get: () => 'interactive' }), 1`);
const pin = await ev(`(() => { const n = performance.getEntriesByType('navigation')[0], ans = new Set(performance.getEntriesByType('resource').map((e) => e.name));
  return { rs: document.readyState, hooks: typeof window.__cmwPaneStatus === 'function', sinceDcl: Math.round(performance.now() - n.domContentLoadedEventEnd),
    unanswered: [...document.querySelectorAll('script[src], link[rel=stylesheet][href], link[rel=preload][href], link[rel=modulepreload][href], img[src]:not([loading=lazy]), iframe[src], object[data], embed[src]')]
      .filter((e) => !(e.tagName === 'IMG' && e.complete)).map((e) => e.src || e.href || e.data).filter((u) => u && !/^(data|blob|about|javascript):/.test(u) && !ans.has(u)) }; })()`);
const pinned = await settled({ max: 1500 });
await ev('delete document.readyState, 1');
const unpinned = await settled({ max: 5000 });
// (the listed holders are more than scripts and sheets: an image the CDN holds, on the pinned document, is what hung names)
await holdCdn(true);
await ev(`(() => { const i = new Image(); i.id = 'kitHeldImg'; i.src = 'https://cdn.jsdelivr.net/npm/mathjax@4.1.3/kit-held.png'; document.body.appendChild(i); Object.defineProperty(document, 'readyState', { configurable: true, get: () => 'interactive' }); return 1; })()`);
const heldImg = await settled({ max: 1500 });
await ev(`document.getElementById('kitHeldImg').remove(), delete document.readyState, 1`);
await holdCdn(false);
info.heldImg = heldImg;
ok('a document held by an unanswered image: settled goes on the page\'s own state, naming the image', heldImg.ok && /unanswered: .*kit-held\.png/.test(heldImg.hung || ''), heldImg);
info.pin = { pin, pinned, unpinned };
ok('(control: the document reads interactive past the grace, the app up, every listed load-holder answered)', pin.rs === 'interactive' && pin.hooks && pin.sinceDcl > GRACE && pin.unanswered.length === 0, info.pin);
ok('a document interactive past the grace with every request answered: settled waits for the load, with no hung', !pinned.ok && pinned.busy.includes('loading') && pinned.hung === undefined, info.pin);
ok('(control: once its readyState is the real one, the same page settles)', unpinned.ok && unpinned.hung === undefined, info.pin);
info.times = { yes: yes.at, took, quick: quick.ms, plain: plain.ms };
return { pass: fails.length === 0, fails, info };
