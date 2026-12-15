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
info.times = { yes: yes.at, took, quick: quick.ms, plain: plain.ms };
return { pass: fails.length === 0, fails, info };
