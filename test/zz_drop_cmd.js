// Local probe (not for merging), #3169: window.__svDropFar on an unfixed ζ x4 frame (x 0.9): how many triangles it
// leaves out, and the frame with and without it (on a renderer without the stripe they should be the same pixels)
const fails = [], info = {};
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
await view(1200, 800, false, false);
const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
await openSteps(PORT, [{ type: 'zeta', params: {}, on: true }], { shapes: [], srcView: { cx: 0, cy: 0, s: 240 } });
await ev(`__cmwSteps({ go: 0, now: true, surf: 'plane', scope: 'all', T: 0 }); 1`);
const SM_IDLE = '(() => { const q = __cmwSphere(); return !q.running && !q.jobs.length && !q.kick; })()';
const QUIET = `GLR.pendingLinks === 0 && ${UNHELD} && __cmwSteps().ready.ready && __cmwSvFixed() && ${SM_IDLE}`;
await ev('__cmwSteps({ x: 0.9 }); 1');
await settled({ max: 180000, until: QUIET });
await ev('__cmwSteps({ fix: false }); 1');
await settled({ max: 180000, until: QUIET });
await grab('keep');
for (const B of [1e28, 1e20, 1e10]) {
  await ev(`window.__svDropFar = ${B}; window.__svDropped = null; __cmwSteps({ fix: false }); 1`);
  await settled({ max: 180000, until: `${QUIET} && window.__svDropped != null` });
  await grab('drop' + B);
  info['B' + B] = { dropped: await ev('window.__svDropped'), apart: await ev(`(() => { const A = window.__heldPx.keep, Bp = window.__heldPx['drop${B}']; if (!A || !Bp || A.length !== Bp.length) return null; let n = 0; for (let i = 0; i < A.length; i += 4) if (Math.max(Math.abs(A[i] - Bp[i]), Math.abs(A[i + 1] - Bp[i + 1]), Math.abs(A[i + 2] - Bp[i + 2])) > 6) n++; return n; })()`) };
}
await ev('window.__svDropFar = 0; 1');
return { pass: false, fails, info };
