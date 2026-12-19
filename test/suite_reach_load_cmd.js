// The plain load ci/suite_reach.js subtracts (#3577): the page opened in the steps view and settled, nothing else. The
// functions that ran here run in every suite, so they say nothing about which suites reach a file; a file whose only
// functions that ran are these is "load" in ci/suite_reach.json. Run by the map's builder (prep), with coverage on; no
// shard lists it (ci/browser_suites.js EXCLUDED). A command file for a CDP daemon.
await load();
const s = await settled({ max: 20000 });
return { pass: s.ok ? 1 : 0, of: 1, settled: s };
