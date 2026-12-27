  // ---------------- the steps view's choices made while a loaded chain waits to be adopted ----------------
  // An example, a link or a saved state brings its own view, and the steps view adopts it at its next sync (svAdopt): the
  // colour plane T, the scope and the surface are set then from Views.svOf, and the thread goes back to plane 0. One of
  // those chosen between the load and that sync, by the person (the colour plane's picker, the Scope switch, the Surface
  // menu or the phone's Sphere key, a plane pressed) or by a tour step, is kept: the sync can land later than the choice
  // (#2892, #2919). A choice made before the first sync is held the same way. svChoiceHeld: { sig, from, [key] }: the chain
  // waiting to be adopted (svSigNow) the choices were made for, SV.sig then (a hold counts only while that is unchanged, so
  // one made before another sync, an edit of the steps view's own or a step shown alone, ends there), and the values chosen
  // (T, scope, surf, and i, the plane the thread goes to); null with none
  let svChoiceHeld = null;
  // a choice of key made now: SV[key] set to v (set false: the caller places it, as svGo the thread), saved (the debounced save()
  // writes S.sv, the steps view's place), and held for the chain that waits to be adopted when one does
  function svChoose(key, v, set = true) {
    if (set) SV[key] = v;
    save();
    // (off the plane no glide keeps a band's walk: its target is freed, GLR.bandWalkFree, and made again by the next one kept)
    if (set && key === 'surf' && v !== 'plane' && GLR.bandWalkFree) GLR.bandWalkFree();
    const sig = svSigNow();
    if (sig === SV.sig) { svChoiceHeld = null; return; }
    if (!svChoiceHeld || svChoiceHeld.sig !== sig || svChoiceHeld.from !== SV.sig) svChoiceHeld = { sig, from: SV.sig };
    svChoiceHeld[key] = v;
  }
  // the value svAdopt sets for key: the one chosen for this chain while it waited, else the view's (v); the choice
  // is used up. edit: the chain adopted is another one an edit or an example loaded, so a scope it changes is that edit's
  // change, kept on its history entry (histScopeEdit)
  function svAdopted(key, v, edit) {
    const h = svChoiceHeld, kept = !!h && h.sig === svSigNow() && h.from === SV.sig && key in h, chosen = kept ? h[key] : v;
    if (h) delete h[key];
    if (edit && key === 'scope') histScopeEdit(SV[key], chosen);
    return chosen;
  }
