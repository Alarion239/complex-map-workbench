  // ---------------- an All-at-once glide's inverse path (map mode 3, #1742) ----------------
  // The inverse path of area shape s under an All-at-once glide's map (mode 3) at u: the plan of stages (a, b] in which
  // each active step k of the span (lo, b] stands for its homotopy at its own time t_k = HR.stepTime(stepT, k, u)
  // (Inverse.homBuilt: no ops at t_k = 0, the step itself at 1) and every step up to lo for itself; its inverse op list
  // (GLChain.buildInverse, invOwnPlan) and the shape's preparation (invOwnPath). Same answer as invHomPath's, and its key's
  // period as invHomPer takes it: Inverse.keyPeriod of the span's plan at u, so the key at u -> 1 meets plane b's (eᶻ's
  // homotopy has 2 pi i / t); with no plan, the steps' up to lo. Its key's points: those of each step k of the span weigh
  // t_k (h.wOf, Inverse.keySing), so that the key goes from plane lo's at u = 0 to plane b's at u = 1 with no jump, a
  // pole that step k's homotopy brings in from infinity coming in with no weight (where it lands beside a pole of an
  // earlier step, as Cayley's pulled back through Joukowski lands beside 0, the two would count twice up to t_k = 0).
  // A step inverted by Newton's method (a NEWT op: its homotopy at t_k < 1, or at t_k = 1 the end of that homotopy's form
  // where the step has no inverse plan of its own, as invHomPath's end) takes the op and seeds it takes in its own glide:
  // the plan is the shape's (its NEWT op's anchor, Inverse.shapeAnchor of the stages before the step at their own times),
  // and its key's points are the caller's, singAt(h) (svSheetKeySpanAt, from h's own), as for any plan with a NEWT op.
  // Only one such step, and only as the span's last live step, whose NEWT op is the plan's first inverted one, with the
  // pixel's own w for input, so that the roots pass (GLR.newtRoots) serves it as it serves a step's glide. Which steps
  // those are is the span's, not u's (spanNewts), so a span whose steps start at different times (stepT) keeps one path
  // the whole glide; any other keeps the carried meshes, with its reason. Forward where a step's homotopy has no exact
  // inverse at its time (those spans keep the carried meshes too)
  // (spanNewts: per chain and span, its live steps whose inverse is Newton's: one up to lo stands for itself, so its own
  // plan (invPlan) holds a NEWT op; one of the span's own, its homotopy does at the middle of one of its glide's parts,
  // svGlideParts: a recognised formula's sub-steps each have ops of their own kinds)
  const spanNewts = new Map();
  function spanNewtSteps(bs, a, lo, b) {
    const ck = `${chainSig[nSteps()]}|${a}|${lo}|${b}`;
    if (spanNewts.has(ck)) return spanNewts.get(ck);
    const ks = [], isNewt = (pl) => !!pl && pl.ok && pl.ops.some((o) => o.kind === 'NEWT');
    for (let k = a + 1; k <= b; k++) {
      if (!bs || !S.steps[k - 1] || S.steps[k - 1].on === false) continue;
      const homNewt = (t) => { try { return isNewt(Inverse.homOps(bs[k - 1], t)); } catch (e) { return false; } };
      if (k <= lo ? isNewt(invPlan(k - 1, k)) : svGlideParts(k).some(homNewt)) ks.push(k);
    }
    if (spanNewts.size >= 64) spanNewts.clear();
    spanNewts.set(ck, ks);
    return ks;
  }
  function invSpanPath(s, a, lo, b, u, stepT, singAt) {
    const F = (reason) => ({ path: 'forward', reason });
    if (!GLR.ok || !GLR.drawInverse || !GLChain.buildInverse) return F('no inverse renderer');
    const ts = [];
    for (let k = lo + 1; k <= b; k++) if (S.steps[k - 1] && S.steps[k - 1].on !== false) ts.push([k, HR.stepTime(stepT, k, u)]);
    let lastLive = 0;
    for (let k = a + 1; k <= b; k++) if (S.steps[k - 1] && S.steps[k - 1].on !== false) lastLive = k;
    const zp = departPane(), bs0 = invHomSkeleton(a, b), nks = spanNewtSteps(bs0, a, lo, b);
    // (#3166 look page, scratch: window.__lookWalkNewt lifts the two refusals, so the Newton step is walked in place)
    if (!window.__lookWalkNewt && nks.length > 1) return F(`Newton steps ${nks.join(' and ')} in one span`);
    if (!window.__lookWalkNewt && nks.length && nks[0] !== lastLive) return F(`a Newton step before the span's last (step ${nks[0]})`);
    const bk = `span|${a}|${lo}|${b}|${ts.map(([k, t]) => k + ':' + t).join(',')}|${chainSig[nSteps()]}${ts.map(([k]) => departKey(bs0 && bs0[k - 1])).join('')}`;
    // (whether the span has a NEWT op at u is remembered, as invHomPath's: its plan is then the shape's)
    const byShape = invHomNewt.get(bk), ck = invNewtKey(bk, byShape, s);
    let h = invHoms.get(ck);
    if (!h) {
      const bs = bs0, bh = bs.slice(), newt = [];
      let plan = null;
      for (const [k, t] of ts) {
        // (a finished step keeps its own ops where it has an inverse plan; else the end of its homotopy's form)
        const end = t >= 1;
        if (end && invPlan(k - 1, k).ok) continue;
        let hk = null;
        try { hk = Inverse.homOps(bs[k - 1], end ? 1 : t, { end, zoomPane: zp }); } catch (e) { hk = null; }
        if (!hk || !hk.ok) { plan = { ok: false, reason: `step ${k}'s homotopy: ${(hk && hk.reason) || 'no inverse'}` }; break; }
        if (hk.ops.some((o) => o.kind === 'NEWT')) {
          let anchor = null;
          try { anchor = Inverse.shapeAnchor(Inverse.planChain(S.steps, bh, a, k - 1), s, clipWin); } catch (e) { anchor = null; }
          for (const o of hk.ops) if (o.kind === 'NEWT') { if (anchor) o.p.anchor = anchor; newt.push(k); }
        }
        bh[k - 1] = Inverse.homBuilt(bs[k - 1], hk);
      }
      h = plan ? { plan, inv: null, preps: new Map(), sing: null, per: undefined } : invOwnPlan(S.steps, bh, a, b);
      const ops = h.plan.ok ? h.plan.ops : [];
      if (!window.__lookWalkNewt && (newt.length > 1 || ops.filter((o) => o.kind === 'NEWT').length > 1)) h = { plan: { ok: false, reason: `Newton steps ${newt.join(' and ')} in one span` }, inv: null, preps: new Map(), sing: null, per: undefined };
      else if (!window.__lookWalkNewt && ops.some((o) => o.kind === 'NEWT') && ops[ops.length - 1].kind !== 'NEWT') h = { plan: { ok: false, reason: `a Newton step before the span's last (step ${newt[0] || ops.find((o) => o.kind === 'NEWT').step})` }, inv: null, preps: new Map(), sing: null, per: undefined };
      h.per = h.plan.ok ? Inverse.keyPeriod(h.plan) : lo > a ? Inverse.keyPeriod(invPlan(a, lo)) : null;
      const tOf = new Map(ts);
      h.wOf = (o) => (tOf.has(o.step) ? Math.min(1, tOf.get(o.step)) : 1);
      // (the plan just made is the shape's when it has a NEWT op: kept under the shape's key)
      const nb = h.plan.ok && h.plan.ops.some((o) => o.kind === 'NEWT');
      if (byShape === undefined) invNewtNote(bk, nb);
      if (invHoms.size >= INV_HOMS_MAX) invHoms.clear();
      invHoms.set(invNewtKey(bk, nb, s), h);
    }
    const own = singAt && h.plan.ok && h.plan.ops.some((o) => o.kind === 'NEWT' || o.glideKey) ? singAt(h) : null;
    return invOwnPath(h, s, a, b, own);
  }
