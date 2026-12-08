// The CDP daemon removes the scripts a command file adds to its pages when the file ends (#3320). The daemon runs every
// command file in one page session; a script one file left installed ran on every page a later file opened, so a later
// install of the same script ran twice (#3299: a late-links shim and a probe's wrappers, doubled).
//   (a) test/cdp_kit/added_scripts.js's track() over a stand-in for the browser's page session (its scripts, and a page
//       open that runs them): two command files each install a script that counts its runs and open a page. Without
//       end() between them (the control: the daemon before #3320) the second page runs the script twice; with it, once.
//       A file that removes its own script leaves end() nothing to remove, and a script the browser no longer holds is
//       skipped;
//   (b) cdpd.js wraps each command file's send with track() and calls end() once the file is done.
// Run: node test/t_cdp_scripts.js
const fs = require('fs'), path = require('path');
const { track } = require(path.join(__dirname, 'cdp_kit', 'added_scripts.js'));
let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };
// a page session's scripts to evaluate on each new document: send(method, params) as CDP answers those two methods, and
// open(), a new document, which runs every script installed (each a counter's name) and answers the counts
function session() {
  const scripts = new Map();
  let next = 1;
  const send = async (method, params) => {
    if (method === 'Page.addScriptToEvaluateOnNewDocument') { const identifier = String(next++); scripts.set(identifier, params.source); return { identifier }; }
    if (method === 'Page.removeScriptToEvaluateOnNewDocument') { if (!scripts.delete(params.identifier)) throw new Error('No script with given id'); return {}; }
    return {};
  };
  const open = () => { const runs = {}; for (const s of scripts.values()) runs[s] = (runs[s] || 0) + 1; return runs; };
  return { send, open, scripts };
}
// one command file on session P: installs the counter script (and removes it itself when own), opens a page -> its runs
async function commandFile(P, files, own) {
  const added = track(P.send);
  const r = await added.send('Page.addScriptToEvaluateOnNewDocument', { source: 'runs' });
  const runs = P.open().runs || 0;
  if (own) await added.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: r.identifier });
  files.push(added);
  return runs;
}
(async () => {
  // (a) the control: no end() between the files
  {
    const P = session(), files = [];
    const one = await commandFile(P, files), two = await commandFile(P, files);
    ok('the control: without end() the second file\'s page runs the script twice', one === 1 && two === 2, { one, two });
  }
  {
    const P = session(), files = [];
    const one = await commandFile(P, files);
    const removed = await files[0].end();
    const two = await commandFile(P, files);
    ok('with end() after each file, each file\'s page runs the script once', one === 1 && two === 1 && removed === 1, { one, two, removed });
    await files[1].end();
    ok('and no script is left installed after the last file', P.scripts.size === 0, [...P.scripts.keys()]);
  }
  {
    const P = session(), files = [];
    await commandFile(P, files, true);
    const removed = await files[0].end();
    ok('a file that removes its own script leaves end() nothing to remove', removed === 0 && P.scripts.size === 0, { removed, left: P.scripts.size });
  }
  {
    const P = session(), added = track(P.send);
    const r = await added.send('Page.addScriptToEvaluateOnNewDocument', { source: 'gone' });
    P.scripts.delete(r.identifier);
    let threw = null, removed = null;
    try { removed = await added.end(); } catch (e) { threw = String(e); }
    ok('a script the browser no longer holds is skipped', threw === null && removed === 0, { threw, removed });
  }
  // (b) the daemon's wiring
  const src = fs.readFileSync(path.join(__dirname, 'cdp_kit', 'cdpd.js'), 'utf8');
  ok('cdpd.js requires added_scripts.js', /require\(path\.join\(DIR, 'added_scripts\.js'\)\)/.test(src));
  ok('cdpd.js gives each command file a send that track() wraps', /const added = track\(H\.send\), HF = Object\.assign\(\{\}, H, \{ send: added\.send \}\);/.test(src) && /let HW = HF\b/.test(src));
  ok('cdpd.js calls end() once the file is done, before its result is written', /await added\.end\(\);[\s\S]{0,200}writeWhole\(path\.join\(Q, f\.replace\('\.js', '\.out'\)\)/.test(src));
  console.log(`t_cdp_scripts: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
