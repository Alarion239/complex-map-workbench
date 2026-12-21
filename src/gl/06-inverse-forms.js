  // ---- the formula bundle (packShapes', #3978) ----
  // Every inverse program's id names the formula bundle of the last pack (invProgKey's formsKey). Made of the formula shapes a
  // pack holds, a view whose draws pack different lists (the steps view Inside regions: the mask job packs plane 0's shapes,
  // the rest frame's layer every plane's) would name two bundles in turn, and no program asked for one would be the one
  // drawn. formsSeed(forms, list): the bundle of forms (packShapes' opts.forms: the visible shapes of every plane the view
  // can draw, the caller's), whatever list a pack holds; of the list's own when forms is none. Its formula shapes by plane
  // (plane 0's first, each plane's in the list's order: a later plane's formula never takes a slot from plane 0's), each
  // at its slot (its level's function ilevN) while there is room (MAX_INV_FORMS: the first so many, the same for every
  // pack) and its GLSL compiles -> {want, wantExpr, wantIds, slotOf (id -> slot), why (id -> the reason of one left out:
  // 'fifth formula shape' or 'formula GLSL')}. Each level's GLSL is kept per expression and slot (formsMemo), so a pack
  // does not compile again a shape another pack compiled
  const formsMemo = new WeakMap();
  const formsOf = (l) => (l || []).filter((s) => s && s.kind === 'formula' && s.visible !== false)
    .map((s, i) => [s, Number.isInteger(s.stage) && s.stage > 0 ? s.stage : 0, i]).sort((p, q) => p[1] - q[1] || p[2] - q[2]).map((x) => x[0]);
  function formsSeed(forms, list) {
    const want = [], wantExpr = [], wantIds = [], slotOf = new Map(), why = new Map(), all = formsOf(forms);
    for (const s of all.length ? all : formsOf(list)) {
      if (want.length >= MAX_INV_FORMS) { why.set(s.id, 'fifth formula shape'); continue; }
      const name = 'ilev' + want.length, memo = s.expr && typeof s.expr === 'object' ? formsMemo.get(s.expr) || new Map() : null;
      let src = memo ? memo.get(name) : null;
      if (!src && GLChain.levelGLSL) { src = GLChain.levelGLSL(s.expr, name); if (memo) { memo.set(name, src); formsMemo.set(s.expr, memo); } }
      if (!src || !src.ok) { why.set(s.id, 'formula GLSL'); continue; }
      slotOf.set(s.id, want.length); want.push(src.source); wantExpr.push(String(s.expr)); wantIds.push(s.id);
    }
    return { want, wantExpr, wantIds, slotOf, why };
  }
  // TEST-HOOK (dropped from the published page by build.py)
  // (tests, #3978: the formula bundle's key of the last pack, GLR.formsKeyNow())
  const formsKeyNow = () => (pack ? pack.formsKey : null);
  // TEST-HOOK
