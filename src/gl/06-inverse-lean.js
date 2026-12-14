  // ---- the lean variant of the inverse program (IX_LEAN, #3065) ----
  // IX_LEAN (02-glsl-inverse.js) compiles out what a draw never reaches when its plan's range kinds are none or clip and its shape is a
  // formula (uShape.x 7): the box range kind (rk == 2) and ixKindLevel's other shape kinds. A program is built lean when the draw it is
  // asked for admits it (leanRefusal reads what the draw is about to set: the range kinds of the plan's prep, the kind of the shape's
  // record, never a guess), and a draw that does not admit it takes the full program, whose preprocessed text holds no IX_LEAN and so computes
  // every range kind and every shape kind's level.
  const LEAN_DEF = '#define IX_LEAN 1\n';
  // the switch back to full: false, and every draw takes the full variant (no lean program is asked for, none noted, no twin to link)
  const LEAN_VARIANT = true;
  // the dashed edge a draw strokes in place of its shape (uShape.x 16), or null: drawInverse's uShape and leanAdmits read the same
  const shapeEdge = (st, rec) => (rec.stage > 0 && st.edge && st.edge.dash && !(st.edge.tint && st.edge.tint[3] > 0) && rec.edge ? rec.edge : null);
  // why a draw does not admit the lean variant, or null when it does: no usable record, a shape other than a formula (or its dashed edge),
  // or a range kind other than none and clip in the plan (prep.rspec, which passData turns into uIxRK)
  function leanRefusal(st, rec) {
    if (!rec || !rec.ok) return 'none';
    if (rec.kind !== 7 || shapeEdge(st, rec)) return 'kind';
    const rs = st.prep && st.prep.rspec;
    return rs && rs.some((sp) => sp && sp.kind !== 'clip') ? 'rk' : null;
  }
  // (a test's setLeanFull(true): every carried draw asks for its full program, as a plan that leaves the predicate does)
  let leanForceFull = false;
  // TEST-HOOK (dropped from the published page by build.py)
  // the draws made, by the variant they asked for and, for the full one, why the draw did not admit the lean one (GLR.leanStats); starts: what
  // the app said of its queue (warmFullVariants' argument) each time a twin's link began, the last 50
  const leanTally = { lean: 0, full: 0, refused: { none: 0, kind: 0, rk: 0, forced: 0 }, starts: [] };
  // TEST-HOOK
  // the lean twin of a carried program's extra, made once per extra so that its key is stable
  const leanOf = new WeakMap();
  const leanTwin = (extra) => {
    if (!leanOf.has(extra)) leanOf.set(extra, Object.assign({}, extra, { lean: true, pre: (extra.pre || '') + LEAN_DEF }));
    return leanOf.get(extra);
  };
  // whether a program is one the variant applies to: the carried colour's (the steps view's exact frames, whose first visit is the wait the lean
  // variant shortens), not the walk alone (the regions' mask and tiling, which the app warms by program, not by draw) nor the NEWT roots pass
  const leanKind = (extra) => !!extra && !!extra.carry && !extra.nrPass;
  // the program extra a draw st is asked for with (at class B, on the globe or not): extra, or its lean twin when the draw admits the lean variant
  // (st.full: never). rec: the
  // draw's shape record, or null where the caller has none yet (a warm-up's: looked up from the shape)
  function leanExtra(st, rec, extra, B, globe) {
    if (!leanKind(extra)) return extra;
    const r = rec || (pack && pack.recs.get(st.shapeId ?? (st.shape && st.shape.id)));
    if (!LEAN_VARIANT || st.full || leanForceFull || leanRefusal(st, r)) return extra;
    leanNote(st, B, globe, extra);
    return leanTwin(extra);
  }
  // TEST-HOOK (dropped from the published page by build.py)
  // a draw made with extra (drawInverse's) counted by the variant it asked for, and the reason for the full one (carried draws only)
  function leanDrawn(st, rec, extra) {
    if (!leanKind(extra)) return;
    if (extra.lean) { leanTally.lean++; return; }
    leanTally.full++;
    leanTally.refused[!LEAN_VARIANT || st.full || leanForceFull ? 'forced' : leanRefusal(st, rec) || 'forced']++;
  }
  // TEST-HOOK
  // ---- the full twins of the lean programs, linked last ----
  // A lean program stands in for its full twin only for the draws that admit it; a draw that does not (a box range kind, another shape) finds the
  // full program missing and shows the stand-in until it has linked. leanNote records each lean ask, and warmFullVariants (the app calls it once its
  // queue has nothing else) links the full twins one at a time, none while another is linking, then hands a linked one to the cold-program
  // warm-up (warmInverse draws it once, at the app's quiet moment), as any program a pane shows
  const leanWant = new Map();
  function leanNote(st, B, globe, extra) {
    const inv = st.inv || (cur.info && cur.info.inverse);
    if (!inv || !inv.ok) return;
    const id = invProgKey(inv, B, globe, extraKey(extra) + (pack ? pack.formsKey : ''));
    if (!leanWant.has(id)) leanWant.set(id, { id, B, globe, extra, inv: st.inv, chain: cur.key, handed: false });
  }
  // links the next full twin that is missing (offView: it holds back no picture) and hands the linked ones on -> how many are not yet handed on
  // (queue: the app's view of its own queue at this call, kept with each link it starts)
  function warmFullVariants(queue) {
    let left = 0, linking = false, next = null;
    for (const [id, w] of leanWant) {
      if (w.chain !== cur.key) { leanWant.delete(id); continue; }
      if (w.handed) continue;
      const pr = /** @type {any} */ (invProgram(w.B, w.globe, false, w.extra, w.inv, true));
      if (pr.state === 'ready') { invProgram(w.B, w.globe, true, w.extra, w.inv, false); w.handed = true; continue; }
      if (pr.state === 'error') { w.handed = true; continue; }
      left++;
      if (pr.state === 'pending') linking = true; else if (!next) next = w;
    }
    if (next && !linking) {
      invProgram(next.B, next.globe, true, next.extra, next.inv, true);
      // TEST-HOOK (dropped from the published page by build.py)
      leanTally.starts.push(queue || null);
      if (leanTally.starts.length > 50) leanTally.starts.shift();
      // TEST-HOOK
    }
    return left;
  }
  // TEST-HOOK (dropped from the published page by build.py)
  // the counts of leanTally and the full twins' progress
  function leanStatsOf() {
    const tw = { wanted: leanWant.size, linked: 0, handed: 0 };
    for (const w of leanWant.values()) { const e = progs.get(w.id); if (e && e.state === 'ready') tw.linked++; if (w.handed) tw.handed++; }
    return Object.assign(JSON.parse(JSON.stringify(leanTally)), { twins: tw });
  }
  // TEST-HOOK
