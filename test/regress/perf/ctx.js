'use strict';
// The perf runner's state, which run.js holds and its modules read: run.js defines each as a getter over its own
// variable, so a module reads the side being measured as run.js has it at that moment (a paired run switches sides).
//   B             the browser (cdp.launch)
//   RES           the results being written: { meta, metrics, details, errors }
//   BASE          the URL the app is served at
//   CURRENT_UNIT  the unit whose scenarios are running (stored on every metric: run.sh re-runs failing units)
//   OPENED        the scenes the running unit opened on the running side (openApp adds to it), or null
//   nsCounter     the count of the pages opened, which names each page's storage namespace (set too: openApp counts it)
module.exports = {};
