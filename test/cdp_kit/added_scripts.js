// The scripts a command file adds to the pages it opens (Page.addScriptToEvaluateOnNewDocument), removed when the file
// ends. The daemon runs every command file in one page session, so a script one file left installed would run on every
// page a later file opens, and a later install of the same script (a late-links shim, a probe's wrappers) would run
// twice. cdpd.js wraps each command file's send with track() and calls end() once the file is done; the daemon's own
// scripts (qa_inject.js, the pinned view) are installed outside it and stay.
// track(send): { send, end }. send(method, params) answers as the given send does, and keeps the identifier of each
// script it adds, forgetting one a remove names; end() removes the scripts still kept, each once (one the browser no
// longer holds, as after its target went, is skipped) and answers how many it removed.
function track(send) {
  const ids = new Set();
  const tracked = async (method, params) => {
    const r = await send(method, params);
    if (method === 'Page.addScriptToEvaluateOnNewDocument' && r && r.identifier) ids.add(r.identifier);
    if (method === 'Page.removeScriptToEvaluateOnNewDocument' && params) ids.delete(params.identifier);
    return r;
  };
  const end = async () => {
    let n = 0;
    for (const identifier of [...ids]) {
      ids.delete(identifier);
      try { await send('Page.removeScriptToEvaluateOnNewDocument', { identifier }); n++; } catch (e) { /* (gone with its target) */ }
    }
    return n;
  };
  return { send: tracked, end };
}

module.exports = { track };
