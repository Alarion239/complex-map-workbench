import sys
root = sys.argv[1]
p = root + '/src/app/21-test-hooks.js'
s = open(p).read()
anchor = "  /** @type {any} */ (window).__cmwSvKey = (b, t, whole, src = 0) => {"
assert s.count(anchor) == 1
hook = r"""  // (scratch #3415: a CPU twin frame of the glide into plane b at t on an nx x ny grid over the pane: per pixel the root
  // z in front, [re, im] (NaN where none), under 'radius' (the radius fade's key at its r = 1 - smoothstep(t)) or 'tau'
  // (the start winner A until lam passes the pixel's tau, then the end winner Z))
  /** @type {any} */ (window).__cmwSvTwinFrame = (b, t, mode, lam, nx, ny) => {
    const T = svTwin(b, t), v = S.srcView, W = paneL.w, H = paneL.h, out = new Array(2 * nx * ny).fill(NaN), r = 1 - smoothstep(0, 1, t);
    for (let j = 0; j < ny; j++) {
      let prev = null;
      for (let i = 0; i < nx; i++) {
        const w = C(v.cx + ((i + 0.5) * W / nx - W / 2) / v.s, v.cy - ((j + 0.5) * H / ny - H / 2) / v.s), rts = T.roots(w, prev);
        prev = rts;
        let pick = null;
        if (mode === 'radius') { let bd = Infinity; for (const z of rts) { const d = T.D('radius', z, r); if (d < bd) { bd = d; pick = z; } } }
        else {
          let A = null, Z = null, dA = Infinity, dZ = Infinity;
          for (const z of rts) { const s1 = T.D('radius', z, 1), e1 = T.D('radius', z, 0); if (s1 < dA) { dA = s1; A = z; } if (e1 < dZ) { dZ = e1; Z = z; } }
          if (A && Z && A !== Z) { const num = T.D('radius', Z, 1) - T.D('radius', A, 1), den = num + (T.D('radius', A, 0) - T.D('radius', Z, 0)), tau = den > 0 ? num / den : 0; pick = tau <= lam ? Z : A; } else pick = A;
        }
        if (pick) { out[2 * (j * nx + i)] = pick.re; out[2 * (j * nx + i) + 1] = pick.im; }
      }
    }
    return out;
  };
"""
s = s.replace(anchor, hook + anchor)
open(p, 'w').write(s)
print('ok')
