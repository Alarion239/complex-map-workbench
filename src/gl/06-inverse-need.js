  // ---- an inverse program's uniform vectors, counted before it is built (#4000) ----
  // GLChain.maxChainSlots reserves the chain programs' other uniforms (GLChain.OTHER_UNIFORM_VECS), not an inverse
  // program's: the walk's own arrays grow with its op list, and a carried or staged program embeds the chain's uChain beside
  // them. invProgram asks invOver before it builds a program: a program whose count (invNeed) is over the GPU's limit
  // (GLChain.uniformLimit: the one GLChain.setUniformVecs was given, else WebGL2's 224) is not built, and the request
  // answers 'error' with over set, as a failed compile answers 'error': the chain draws forward. invNeed adds what the fragment stage declares, as
  // test/t_inverse_uniforms.js counts it from the expanded source (one vector a scalar or vecN, an array its length times
  // that, a sampler none), from what the source is made of, with no scan of its text:
  // - INV_FIXED, the variant's uniforms with no optional part, on the plane: plain (no carried colour), carry (the carried
  //   colour, its whole-plane, lazy and lean twins, and the NEWT roots pass) and staged (a shape of a later plane);
  // - the walk's arrays: uInv[S] and five of length N (uIxRef, uIxN, uIxRK, uIxAB, uIxBox), S and N the op list's
  //   (GLChain.buildInverse's slots and nOps, at least 1 each);
  // - carried and staged: uChain, the chain's slotsOwn (slots in the staged program when its chain has chainRangeJ, whose
  //   uIxChainJ is one more), and CARRY_CAUCHY's uniforms in the Cauchy style's variant (extra.cz);
  // - staged, on the plane and the globe: INV_TERM's far, the far-candidate test's uShBoxS and uIxKeepT (ST_AT_GLSL's, under
  //   IX_STAGED: #3952);
  // - INV_TERM, each optional part where it is compiled in: the globe's view, the NEWT roots' texture read (the plane's,
  //   nrCount), a root's sector copy (inv.sec), two periodic families' stop (inv.pre), the saturation anchor (inv.anc), a
  //   REPT op (inv.rept: ten, and its levels' two arrays, GLChain.reptLevels, read as a program is counted, Inverse loading
  //   after this file), ζ's table of ln k (a chain or a formula of the bundle with ζ), a formula bundle (IX_FORMS's
  //   uFormSlot), the staged exclusion (IX_STSKIP, stCompiled, the plane's) and the cold-compile nonce (coldNonce, a
  //   test's, the plain program's)
  const INV_FIXED = { plain: 69, carry: 83, staged: 96 };
  const INV_TERM = { globe: 1, nr: 1, cz: 53, chainJ: 1, sec: 4, pre: 4, anc: 14, rept: 10, far: 2, logK: GLChain.ZETA_LN_K_COUNT / 4, forms: 1, stSkip: 8, nonce: 1 };
  // the variant family of an inverse program's extra (INV_FIXED's key)
  const invFamily = (extra) => (!extra || !extra.carry ? 'plain' : extra.staged ? 'staged' : 'carry');
  // the uniform vectors of the fragment stage invSources(info, B, globe, forms, extra) declares
  function invNeed(info, globe, forms, extra) {
    const inv = info.inverse, fam = invFamily(extra), T = INV_TERM, staged = fam === 'staged';
    const src = fam === 'plain' ? '' : staged ? info.sourceJ : info.source, j = staged && info.sourceJ !== info.source;
    let n = INV_FIXED[fam] + Math.max(1, inv.slots) + 5 * Math.max(1, inv.nOps);
    if (fam !== 'plain') n += (j ? info.slots + T.chainJ : info.slotsOwn) + (extra.cz ? T.cz : 0);
    if (staged) n += T.far + (!globe && stCompiled(info) ? T.stSkip : 0);
    n += globe ? T.globe : nrCount(inv.nr) ? T.nr : 0;
    n += (inv.sec ? T.sec : 0) + (inv.pre ? T.pre : 0) + (inv.anc ? T.anc : 0) + (inv.rept ? 2 * GLChain.reptLevels() + T.rept : 0) + (forms.length ? T.forms : 0) + (coldNonce && !extra ? T.nonce : 0);
    return n + ([src, ...forms].some((s) => s.includes('uLogK[')) ? T.logK : 0);
  }
  const INV_OVER_REASON = 'exact image needs more shader parameters than this GPU allows';
  // the program variant of extra on a surface, the refusal record's key: its family, its style (the Cauchy style's, extra.cz)
  // and the surface (globe: the globe's, else the plane's)
  const invVariant = (extra, globe) => `${invFamily(extra)}${extra && extra.cz ? ' Cauchy-style' : ''} inverse program${globe ? ' on the globe' : ''}`;
  // the refusals made, by chain, variant and limit: one variant refused for a chain stays refused at that limit, whatever op
  // list a later request brings (a glide's invOv), so a chain's rest and its glides draw by one path; another variant (the
  // other style, the other surface) and another limit ask again
  const invRefused = new Set();
  // INV_OVER_REASON when the current chain's programs of extra's variant on this surface are refused at the GPU's limit,
  // else null: a recorded refusal answers for every program of the variant, one already built included. count: a request
  // that would build the program, which counts it (invNeed) and records a refusal (one console line)
  function invOver(info, globe, extra, count) {
    const lim = GLChain.uniformLimit(), v = invVariant(extra, globe), k = `${cur.key}|${v}|${lim}`;
    if (invRefused.has(k)) return INV_OVER_REASON;
    if (!count) return null;
    const need = invNeed(info, globe, pack ? pack.forms : [], extra);
    if (need <= lim) return null;
    invRefused.add(k);
    console.info(`exact images: the ${v} needs ${need} uniform vectors, over this GPU's ${lim}; not built, this chain draws forward`);
    return INV_OVER_REASON;
  }
  // inverseStatus's answer: the whole status (state, reason, over) when full, else its state alone
  const invStatusOf = (r, full) => (full ? r : r.state);
