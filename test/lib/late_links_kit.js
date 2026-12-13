// The late-links shim (test/lib/late_links.js) as the script a page loads with: the delay it reads (window.__lateLinkMs),
// then the shim. A CommonJS module, as test/lib/layout_baseline.js is: a suite loads it with
// `const { installLateLinks } = process.mainModule.require(path.join(DIR, '..', 'lib', 'late_links_kit.js'))` (the daemon's
// own require), ci/fxc_size.js with require.
// - lateLinksSource(ms): the source, for a script that adds more to it (ci/fxc_size.js's capture);
// - installLateLinks(send, ms): Page.addScriptToEvaluateOnNewDocument with that source, through the suite's send, before the
//   pages the session loads next; it answers the call's result, whose identifier Page.removeScriptToEvaluateOnNewDocument
//   needs.
const fs = require('fs');
const path = require('path');

const SHIM = fs.readFileSync(path.join(__dirname, 'late_links.js'), 'utf8');
const lateLinksSource = (ms) => `window.__lateLinkMs = ${ms};\n${SHIM}`;
const installLateLinks = (send, ms) => send('Page.addScriptToEvaluateOnNewDocument', { source: lateLinksSource(ms) });

module.exports = { lateLinksSource, installLateLinks };
