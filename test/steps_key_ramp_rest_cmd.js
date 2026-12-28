// The end key's front ramp at rest (#3897's bar 4; the consultant's decision on #3695, 7872093872): on every catalog
// example, the steps view (Everywhere, the plane, alpha 1, the paths off) at rest on its last plane, its frame against the
// switch frame (__cmwSteps({ keyRamp: false }), the key crossings switched hard): a pixel more than DIFF levels from the
// switch frame is blended; it is on the switch's line when a pixel within LINE px of it has a neighbour more than EDGE
// levels apart in the switch frame (the hard edge the ramp softens). The row: no blended pixel off such a line, on any
// example (a blended area beyond the thin lines). Per example, the blended pixels and those off a line are info.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const DIFF = 2, EDGE = 8, LINE = 2;   // levels, levels, px
const PNG = process.mainModule.require(path.join(DIR, 'png.js')), decode = (dataUrl) => PNG(Buffer.from(dataUrl.split(',')[1], 'base64'));
const DRAWN = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
const IDLE = `(() => { const q = __cmwSvIdle({ watch: true }); return !q.busy && !q.left; })()`;
const frameAt = async (ramp) => {
  await ev(`__cmwSteps({ keyRamp: ${ramp} }), 1`);
  const w = await settled({ max: 120000, until: `__cmwSteps().ready.ready && __cmwSvFixed() && ${IDLE} && ${DRAWN}` });
  const hook = await ev('__cmwSteps().keyRamp');
  return { img: decode(await ev("document.getElementById('canvasL').toDataURL('image/png')")), ok: w.ok, hook };
};
const apart = (f, g, k) => Math.max(Math.abs(f.data[k] - g.data[k]), Math.abs(f.data[k + 1] - g.data[k + 1]), Math.abs(f.data[k + 2] - g.data[k + 2]));
const within = (g, k, j) => Math.max(Math.abs(g.data[k] - g.data[j]), Math.abs(g.data[k + 1] - g.data[j + 1]), Math.abs(g.data[k + 2] - g.data[j + 2]));
// (the blended pixels of f against the switch frame g, and those of them with no hard edge of g within LINE px)
const judge = (f, g) => {
  const { w, h, ch } = g, edge = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = (y * w + x) * ch;
      if ((x + 1 < w && within(g, k, k + ch) > EDGE) || (y + 1 < h && within(g, k, k + w * ch) > EDGE)) edge[y * w + x] = 1;
    }
  }
  let n = 0;
  const off = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!(apart(f, g, (y * w + x) * g.ch) > DIFF)) continue;
      n++;
      let line = false;
      for (let dy = -LINE - 1; dy <= LINE && !line; dy++) for (let dx = -LINE - 1; dx <= LINE && !line; dx++) { const X = x + dx, Y = y + dy; line = X >= 0 && Y >= 0 && X < w && Y < h && edge[Y * w + X] === 1; }
      if (!line) off.push([x, y]);
    }
  }
  return { n, off: off.length, at: off.slice(0, 4) };
};
try {
  await view(1200, 800, false, false);
  await loadView('steps', 'svrr' + Date.now(), { v3: true, v4: true, v5: true, v6: true, shapes: [], nextId: 50, focus: 0, steps: [{ type: 'custom', params: { expr: 'z' }, on: true }], sv: { at: 0, T: 1 } });
  await settled({ max: 60000, until: '__cmwSteps().ready.ready' });
  const rows = [];
  for (let i = 0; i < 80; i++) {
    const has = await ev(`(() => { try { return !!__cmwExample(${i}); } catch (e) { return false; } })()`);
    if (!has) break;
    const ready = (await settled({ max: 60000, until: '__cmwSteps().ready.ready' })).ok;
    const n = await ev("__cmwSet('paths', false), __cmwSet('alpha', 1), __cmwSteps({ scope: 'all', surf: 'plane' }), __cmwP().steps.filter((s) => s.on !== false).length");
    await ev(`__cmwSteps({ x: ${n} }), 1`);
    const g = await frameAt(false), f = await frameAt(true);
    const name = await ev('__cmwP().title || (__cmwP().steps || []).map((s) => s.type).join(",")');
    const waits = { ready, switch: g.ok, frame: f.ok }, hooks = [g.hook, f.hook];
    rows.push(Object.assign({ i, name, x: n, waits, hooks }, judge(f.img, g.img)));
  }
  info.rows = rows.filter((r) => r.n > 0);
  info.examples = rows.length;
  const late = (r) => !r.waits.ready || !r.waits.switch || !r.waits.frame;
  info.waited = rows.filter(late).map((r) => [r.i, r.name, r.waits]);
  ok('control: the catalog was walked', rows.length > 10, rows.length);
  const switched = (r) => r.hooks[0] === false && r.hooks[1] === true;
  ok('control: each switch frame was drawn switched and each frame ramped (__cmwSteps().keyRamp false, then true)',
    rows.every(switched), rows.filter((r) => !switched(r)).map((r) => r.i));
  ok(`at rest on its last plane, no catalog example shows a blended pixel (more than ${DIFF} levels from the switch frame) farther than ${LINE} px from a hard edge of the switch frame`, rows.every((r) => r.off === 0), rows.filter((r) => r.off > 0));
} catch (e) {
  fails.push({ name: 'the suite threw', got: String((e && e.stack) || e).slice(0, 600) });
} finally {
  await ev('__cmwSteps({ keyRamp: true }), 1');
}
return { pass: fails.length === 0, fails, info };
