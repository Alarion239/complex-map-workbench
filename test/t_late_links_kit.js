// test/lib/late_links_kit.js: the one place the late-links shim (test/lib/late_links.js) is turned into the script a page
// loads with. lateLinksSource(ms) is the delay, then the shim, exactly; installLateLinks(send, ms) hands that source to
// Page.addScriptToEvaluateOnNewDocument and answers what the call answers (its identifier, which a suite that removes the
// script later needs); ci/fxc_size.js builds its injected script from the same source.
const fs = require('fs');
const path = require('path');
let pass = 0, fail = 0;
const ok = (name, c, d) => { if (c) pass++; else { fail++; console.log('FAIL', name, d || ''); } };
const SHIM = fs.readFileSync(path.join(__dirname, 'lib', 'late_links.js'), 'utf8');

const kit = require('./lib/late_links_kit');
ok('the kit exports lateLinksSource and installLateLinks', typeof kit.lateLinksSource === 'function' && typeof kit.installLateLinks === 'function');
ok('the source is the delay, then the shim, as the suites built it', kit.lateLinksSource(2500) === `window.__lateLinkMs = 2500;\n${SHIM}`);
ok('the delay is the one asked', kit.lateLinksSource(100).startsWith('window.__lateLinkMs = 100;\n') && kit.lateLinksSource(7).startsWith('window.__lateLinkMs = 7;\n'));

const calls = [];
const send = async (method, params) => { calls.push([method, params]); return { identifier: '42' }; };
(async () => {
  const r = await kit.installLateLinks(send, 2500);
  ok('installLateLinks makes one Page.addScriptToEvaluateOnNewDocument call with the source', calls.length === 1 && calls[0][0] === 'Page.addScriptToEvaluateOnNewDocument' && calls[0][1].source === kit.lateLinksSource(2500), calls);
  ok('installLateLinks answers the call\'s result (its identifier)', r && r.identifier === '42', r);
  const src = fs.readFileSync(path.join(__dirname, '..', 'ci', 'fxc_size.js'), 'utf8');
  ok('ci/fxc_size.js builds its injected script from the kit', /lateLinksSource\(LATE_LINK_MS\)/.test(src) && !/late_links\.js/.test(src.replace(/\/\/.*$/gm, '')), 'fxc_size');
  const dup = fs.readdirSync(__dirname).filter((f) => /_cmd\.js$/.test(f) && /addScriptToEvaluateOnNewDocument[^\n]*__lateLinkMs|__lateLinkMs[^\n]*late_links\.js/.test(fs.readFileSync(path.join(__dirname, f), 'utf8')));
  ok('no suite builds the late-links script itself: each calls the kit', dup.length === 0, dup);
  console.log(`t_late_links_kit: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
