// The carried meshes' sheet order where two sheets' keys nearly tie (#3250): [z^5 + z, Cayley] All at once, whose glide the
// carried meshes draw (its span path refuses: a Newton step before the span's last), frozen at x = X (t about 0.25) at x1/4,
// x1 and x4, in the Phase style (a point's colour its argument's alone, whatever the frame's footprints). Where two of a
// pixel's points lie at nearly the same distance from the key's centre (z^5 + z is nearly symmetric under z -> iz), their
// keys differ by little along a long curve, and the frame must show the nearer one up to that curve, not along its
// triangles' edges. The reference is a CPU twin in double precision (__cmwSteps().glideMap, the frame's map): along every
// ROW_STEP-th row of the pane, the pixel's NROOTS points by Newton's method (seeded from SEED radii from 0.01 to 100, log-spaced, by SEED angles at each row's
// start and continued from the pixel before; at CHECK pixels a row, a 2 SEED x 2 SEED seeding finds no other), ordered by
// the key (KEY_STEPS ln(1 + log2(1 + |z - c| / R)), the meshes' own, __cmwSvKey), and, between two pixels whose front points
// differ, the place the two keys are equal (bisection: the exact sheet boundary). The frame's colour at a pixel tells which
// of the two points it shows (the colour of each argument, read off plane z at rest on a ring about 0):
// - control: the glide's frame is the carried meshes', at x X; the twin finds NROOTS points at every pixel and the check's
//   seeding no more; at least MIN_CROSS boundary crossings where the two points' colours are LEVELS apart;
// - at every crossing, the frame's pixels within WIN px of it that show the other point than the twin's front lie within
//   TOL_PX of it (+ the key's own resolution there, KEY_EPS steps over the key difference's slope): no teeth;
// - at the pixels SIDE px either side of every crossing, the frame shows the twin's front point (at most BAD_MAX not).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const X = 0.5014, ZOOMS = [[0.25, 0, 0], [1, 0, 0], [4, -0.45, 1.75]], CLK = 8, SLOW = 0.5, LEVELS = 60, MATCH = 12, NROOTS = 5, SEED = 24, CHECK = 4;
const ROW_STEP = 8, WIN = 40, TOL_PX = 1.5, KEY_EPS = 2, SIDE = [3, 6], MIN_CROSS = 8, BAD_MAX = 0;
const CAYLEY = { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true };
const P5 = { type: 'poly', params: { co: '1, 0, 0, 0, 1, 0' }, on: true };
const drawn = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
await view(1200, 800, false, false);
for (const [zoom, wx, wy] of ZOOMS) {
  const ns = 'sheettie' + Date.now();
  const st = { v3: true, v4: true, v5: true, v6: true, alpha: 1, shapes: [], steps: [P5, CAYLEY], nextId: 50, focus: 0, srcView: { cx: wx, cy: wy, s: 90 * zoom }, homAll: true };
  await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await adopted();
  await ev(`__cmwSet('alpha', 1), __cmwSet('paths', false), __cmwSet('dc', 'phase'), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }), 1`); await settled({});
  await ev('__cmwSteps({ T: 0 }), 1'); await settled({});
  await settled({ max: 180000, until: `!__cmwSteps().moving && __cmwSvFixed() && ${drawn}` });
  // (the colour of each argument: plane z at rest, the median of the pixels on radii 0.4 to 0.6 of the pane's half height about 0)
  await ev(`(() => { const c = document.getElementById('canvasL'), W = c.width, H = c.height, d = c.getContext('2d').getImageData(0, 0, W, H).data;
    const v = __cmwSteps().win, s = v[2] * (W / c.clientWidth), ox = W / 2 - v[0] * s, oy = H / 2 + v[1] * s, R0 = 0.4 * H / 2, R1 = 0.6 * H / 2, T = [];
    for (let k = 0; k < 720; k++) { const a = (k + 0.5) / 720 * 2 * Math.PI, ch = [[], [], []];
      for (let r = R0; r <= R1; r += 1) { const px = Math.round(ox + r * Math.cos(a)), py = Math.round(oy - r * Math.sin(a)); if (px < 0 || py < 0 || px >= W || py >= H) continue; const i = 4 * (py * W + px); for (let q = 0; q < 3; q++) ch[q].push(d[i + q]); }
      T.push(ch.map((x) => { x.sort((p, q) => p - q); return x[x.length >> 1]; })); }
    window.__argCol = (z) => { let a = Math.atan2(z[1], z[0]); if (a < 0) a += 2 * Math.PI; return T[Math.min(719, Math.floor(a / (2 * Math.PI) * 720))]; };
    return 1; })()`);
  await ev(`(() => { const L = window.__tie = { done: false, at: null };
    const tick = () => { if (L.done) return; const x = __cmwSvX();
      if (x >= ${X}) { __cmwSteps({ clock: 1e-9 }); L.done = true; L.at = x; return; }
      if (x >= ${X} - 0.02) __cmwSteps({ clock: ${SLOW} });
      requestAnimationFrame(tick); };
    __cmwSteps({ clock: ${CLK} }); __cmwSteps({ go: __cmwSteps().planes.length - 1 }); requestAnimationFrame(tick); return 1; })()`);
  await settled({ max: 180000, until: 'window.__tie.done', only: true });
  await sleep(300); await settled({ max: 180000, until: drawn });
  const rec = await ev('(() => { const g = __cmwSteps().glide; return { x: __cmwSteps().x, path: g && g.path, b: g && g.b }; })()');
  // the twin, in the page (double precision): rows, their points, crossings, and the frame's colour at them
  await ev(`(() => {
    const c = document.getElementById('canvasL'), W = c.width, H = c.height, img = c.getContext('2d').getImageData(0, 0, W, H).data;
    const v = __cmwSteps().win, s = v[2] * (W / c.clientWidth), F = __cmwSteps().glideMap, key = __cmwSvKey(${rec.b || 2});
    const cx = 0.5 * (key.win.x0 + key.win.x1), cy = 0.5 * (key.win.y0 + key.win.y1), R = key.R;
    const KEY = (z) => 16384 * Math.log(1 + Math.min(63, Math.log2(1 + Math.hypot(z[0] - cx, z[1] - cy) / R)));
    const wOf = (px, py) => [v[0] + (px + 0.5 - W / 2) / s, v[1] - (py + 0.5 - H / 2) / s];
    const newton = (z, w) => { let x = z[0], y = z[1];
      for (let i = 0; i < 120; i++) { const f = F(x, y), e = 1e-7 * (1 + Math.hypot(x, y)), fx = F(x + e, y), gx = F(x - e, y);
        const dr = (fx[0] - gx[0]) / (2 * e), di = (fx[1] - gx[1]) / (2 * e), er = f[0] - w[0], ei = f[1] - w[1], dd = dr * dr + di * di;
        if (!(dd > 0)) return null; let sr = (er * dr + ei * di) / dd, si = (ei * dr - er * di) / dd;
        const n = Math.hypot(sr, si), cap = 0.5 * (1 + Math.hypot(x, y)); if (n > cap) { sr *= cap / n; si *= cap / n; } x -= sr; y -= si;
        if (!(Math.hypot(x, y) < 1e4)) return null; if (Math.hypot(sr, si) < 1e-13 * (1 + Math.hypot(x, y))) break; }
      const f = F(x, y); return Math.hypot(f[0] - w[0], f[1] - w[1]) < 1e-9 * (1 + Math.hypot(w[0], w[1])) ? [x, y] : null; };
    const dedupe = (L) => { const out = []; for (const z of L) if (z && out.every((q) => Math.hypot(q[0] - z[0], q[1] - z[1]) > 1e-6 * (1 + Math.hypot(z[0], z[1])))) out.push(z); return out; };
    const seeded = (w, n) => { const L = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const r = Math.pow(10, -2 + 4 * (i + 0.5) / n), a = 2 * Math.PI * (j + 0.5 * (i & 1)) / n; L.push(newton([r * Math.cos(a), r * Math.sin(a)], w)); } return dedupe(L); };
    const col = (px, py) => { const i = 4 * (py * W + px); return [img[i], img[i + 1], img[i + 2]]; };
    const dist = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
    const out = { rows: 0, short: 0, extra: 0, changes: 0, alike: 0, crossings: [], bad: 0, sideChecked: 0, worst: 0 };
    // (continuation: the points at the step's end from those at its start, halving the step until each moves less than a
    // third of the points' least distance apart and all stay distinct)
    const sep = (L) => { let m = Infinity; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) m = Math.min(m, Math.hypot(L[i][0] - L[j][0], L[i][1] - L[j][1])); return m; };
    const track = (Z, w0, w1, depth = 0) => {
      const N = Z.map((z) => newton(z, w1)), m = sep(Z);
      if (N.every(Boolean) && dedupe(N).length === Z.length && N.every((q, i) => Math.hypot(q[0] - Z[i][0], q[1] - Z[i][1]) < m / 3)) return N;
      if (depth >= 16) return null;
      const wm = [0.5 * (w0[0] + w1[0]), 0.5 * (w0[1] + w1[1])], M = track(Z, w0, wm, depth + 1);
      return M && track(M, wm, w1, depth + 1); };
    let Z0 = seeded(wOf(W >> 1, H >> 1), 2 * ${SEED}), w0 = wOf(W >> 1, H >> 1);
    if (Z0.length !== ${NROOTS}) out.short++;
    const row = (py) => {
      if (Z0.length !== ${NROOTS}) return false;
      out.rows++;
      const ws = wOf(0, py), S0 = track(Z0, w0, ws);
      if (!S0) { out.short++; Z0 = []; return false; }
      Z0 = S0; w0 = ws;
      let Z = S0;
      const rows = [Z];
      for (let px = 1; px < W; px++) {
        const N = track(Z, wOf(px - 1, py), wOf(px, py));
        if (!N) { out.short++; break; }
        rows.push(N); Z = N;
        if (px % Math.floor(W / ${CHECK}) === 0 && seeded(wOf(px, py), 2 * ${SEED}).some((q) => N.every((z) => Math.hypot(q[0] - z[0], q[1] - z[1]) > 1e-6 * (1 + Math.hypot(z[0], z[1]))))) out.extra++;
      }
      if (rows.length !== W) return true;
      const best = (q, y) => { const pc = col(q, y), ds = rows[q].map((z) => dist(pc, window.__argCol(z))); let bi = 0; ds.forEach((d, i) => { if (d < ds[bi]) bi = i; }); return bi; };
      const front = rows.map((L) => { let bi = 0; L.forEach((z, i) => { if (KEY(z) < KEY(L[bi])) bi = i; }); return bi; });
      for (let px = 0; px + 1 < W; px++) {
        const a = front[px], b = front[px + 1];
        if (a === b) continue;
        out.changes++;
        // (the exact crossing: the two points' keys equal, by bisection on the row's place between the two pixels)
        let lo = px, hi = px + 1, za = rows[px][a], zb = rows[px][b];
        for (let it = 0; it < 30; it++) { const m = 0.5 * (lo + hi), w = [v[0] + (m + 0.5 - W / 2) / s, v[1] - (py + 0.5 - H / 2) / s], A = newton(za, w), B = newton(zb, w); if (!A || !B) break; if (KEY(A) - KEY(B) < 0) { lo = m; za = A; zb = B; } else { hi = m; za = A; zb = B; } }
        const xs = 0.5 * (lo + hi), slope = Math.abs((KEY(rows[Math.min(W - 1, px + 4)][a]) - KEY(rows[Math.min(W - 1, px + 4)][b])) - (KEY(rows[Math.max(0, px - 3)][a]) - KEY(rows[Math.max(0, px - 3)][b]))) / 7;
        const ca = window.__argCol(rows[px][a]), cb = window.__argCol(rows[px][b]);
        if (dist(ca, cb) <= ${LEVELS}) { out.alike++; continue; }
        // (the frame's pixels within WIN px that show the other point than the twin's front, and how far from the crossing)
        let far = 0;
        for (let q = Math.max(0, Math.floor(xs - ${WIN})); q <= Math.min(W - 1, Math.ceil(xs + ${WIN})); q++) {
          const f = front[q] === a || front[q] === b ? front[q] : null; if (f == null) continue;
          const o = f === a ? b : a, fc = window.__argCol(rows[q][f]), oc = window.__argCol(rows[q][o]), pc = col(q, py);
          if (dist(fc, oc) <= ${LEVELS}) continue;
          if (best(q, py) === o && dist(pc, oc) <= ${MATCH}) far = Math.max(far, Math.abs(q + 0.5 - (xs + 0.5)));
        }
        const tol = ${TOL_PX} + ${KEY_EPS} / Math.max(slope, 1e-9);
        let bad = 0;
        for (const d of [-${SIDE[1]}, -${SIDE[0]}, ${SIDE[0]}, ${SIDE[1]}]) {
          const q = Math.round(xs + d); if (q < 0 || q >= W) continue;
          const f = front[q]; if (f !== a && f !== b) continue;
          const o = f === a ? b : a, fc = window.__argCol(rows[q][f]), oc = window.__argCol(rows[q][o]), pc = col(q, py);
          if (dist(fc, oc) <= ${LEVELS} || Math.abs(d) <= tol) continue;
          out.sideChecked++; if (best(q, py) === o && dist(pc, oc) <= ${MATCH}) bad++;
        }
        out.bad += bad;
        const dbg = far > tol ? [] : null;
        if (dbg) for (let q = Math.max(0, Math.floor(xs - ${WIN})); q <= Math.min(W - 1, Math.ceil(xs + ${WIN})); q++) if (best(q, py) !== front[q]) { const pc = col(q, py), ds = rows[q].map((z) => dist(pc, window.__argCol(z))); let bi = 0; ds.forEach((d, i) => { if (d < ds[bi]) bi = i; }); dbg.push([q, front[q], bi, ds[bi], rows[q].map((z) => Math.round(KEY(z))).join('/'), rows[q].map((z) => z.map((u) => +u.toFixed(2)).join(',')).join(' ')]); }
        out.crossings.push({ y: py, x: +xs.toFixed(2), far: +far.toFixed(1), tol: +tol.toFixed(2), bad, a, b, dbg });
        out.worst = Math.max(out.worst, far - tol);
      }
      return true;
    };
    window.__twin = { H, row, end: () => { out.n = out.crossings.length; out.over = out.crossings.filter((c) => c.far > c.tol).length;
      out.crossings = out.crossings.sort((p, q) => (q.far - q.tol) - (p.far - p.tol)).slice(0, 12); return out; } };
    return 1; })()`);
  // (a row a page call: the continuation and the check's seeding take seconds a row)
  const TH = await ev('window.__twin.H');
  for (let py = ROW_STEP >> 1; py < TH; py += ROW_STEP) if (!(await ev(`window.__twin.row(${py})`))) break;
  const k = await ev('window.__twin.end()');
  const r = info[`x${zoom}`] = Object.assign({ rec }, k);
  ok(`x${zoom}: control: the frame is the carried meshes' at x ${X}; the twin finds ${NROOTS} points at every pixel and the check no more; at least ${MIN_CROSS} crossings`, rec.path === 'mesh' && Math.abs(rec.x - X) < 0.002 && k.short === 0 && k.extra === 0 && k.n >= MIN_CROSS, r);
  ok(`x${zoom}: no teeth: every crossing's wrong-sheet pixels within ${TOL_PX} px (+ the key's resolution) of the twin's boundary`, k.over === 0, r);
  ok(`x${zoom}: the frame shows the twin's front point ${SIDE.join(' and ')} px either side of every crossing (at most ${BAD_MAX} not)`, k.bad <= BAD_MAX, r);
}
return { pass: fails.length === 0, fails, info };
