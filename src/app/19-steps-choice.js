  // ---------------- the steps view's scope chosen while a loaded chain waits to be adopted ----------------
  // An example, a link or a saved state brings its own view, and the steps view adopts it at its next sync (svAdopt):
  // the scope is set then from Views.svOf. A scope chosen between the load and that sync (the Scope switch, a tour
  // step's look, a test's hook) is the person's, and is kept: the sync can land later than the choice (#2892).
  // svScopeHeld: the chain (svSigNow) the scope was chosen for while it waited to be adopted; null otherwise
  let svScopeHeld = null;
  // the scope v chosen now, held for the chain that waits to be adopted when one does
  function svScopeChosen(v) {
    SV.scope = v;
    const sig = SV.sig != null ? svSigNow() : null;
    svScopeHeld = sig != null && sig !== SV.sig ? sig : null;
  }
  // the scope svAdopt sets: the one chosen for this chain while it waited, else the view's (o.scope); the hold ends
  function svScopeAdopted(o) {
    const kept = svScopeHeld != null && svScopeHeld === svSigNow();
    svScopeHeld = null;
    return kept ? SV.scope : o.scope;
  }
