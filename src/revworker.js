// @ts-check
'use strict';
// The web worker that builds a step's series-reversion table off the main thread (#1937): tools/bundle.mjs bundles this
// file on its own and hands its text to the page (globalThis.CMW_REV_WORKER), which starts it from a Blob
// (GlideRev). A message {id, step, S, V, tol: {px, p: [re, im], D, t0}, K, prune} builds the table of step (STEPS) for the
// boxes S and V at the zoom path's tolerance (tol(z) = px max(t0, |z − p| / D): an error in a glide frame's z′ is
// divided by t, and t >= |z − p| / D for the frames whose preimages reach z; prune: Reversion.build's); the answer,
// {id, packed, gpu, ms, cells, maxErr} (Reversion.pack's arrays and GLSLRev.pack's textures, their buffers transferred), or
// {id, error} (a table that does not fit the GPU, GLSLRev.revFits, is one).
import { CX } from './cx.js';
import { Reversion } from './reversion.js';
import { GLSLRev } from './glslrev.js';

// the steps a table is built for: f, f′, f at many points at once, and the poles
const STEPS = {
  gamma: { f: CX.gamma, df: (z) => CX.mul(CX.gamma(z), CX.digamma(z)), fInto: CX.gammaInto, poles: Array.from({ length: 41 }, (_, k) => CX.C(-k, 0)) },
};
/** @param {MessageEvent} e */
self.onmessage = (e) => {
  const { id, step, S, V, tol, K, prune } = e.data, st = STEPS[step];
  try {
    if (!st) throw new Error('no table for step ' + step);
    const p = CX.C(tol.p[0], tol.p[1]), t0 = performance.now();
    const tab = Reversion.build({ f: st.f, df: st.df, fInto: st.fInto, poles: st.poles, S, V, K, tol: (z) => tol.px * Math.max(tol.t0, CX.abs(CX.sub(z, p)) / tol.D), prune });
    if (!GLSLRev.revFits(tab)) throw new Error('the table does not fit the GPU (GLSLRev.revFits)');
    const packed = tab.packed, gpu = GLSLRev.pack(tab);
    /** @type {any} */ (self).postMessage({ id, packed, gpu, ms: performance.now() - t0, cells: tab.cellCount, failed: tab.stats.failed, maxErr: tab.stats.maxErr },
      [packed.f64.buffer, packed.starts.buffer, packed.counts.buffer, packed.refs.buffer, gpu.cells.buffer, gpu.idx.buffer]);
  } catch (err) {
    self.postMessage({ id, error: String(err && err.message || err) });
  }
};
