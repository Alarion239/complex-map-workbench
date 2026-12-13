// The carried strips' miter joints (#3266, #3281; CARRY_STRIP_VS, GLR._src's carryStrip vertex stage, compiled alone): a lip's
// polyline of 8 equal chords of 40 device px, turning by theta at every joint, its places given by a stand-in for the chain's
// mapPoint (so no scene need have a lip's image that bends), the corners of every quad read back by transform feedback of
// gl_Position (6 a segment: (i, -), (i + 1, -), (i + 1, +), (i, -), (i + 1, +), (i, +)). At every joint, for theta 0, 30, 90, -90 and
// 150 degrees (a joint's two quads set their shared corners by the joint's own values, and the outside of the turn is closed):
// - the two quads' corners at the joint are the same to the bit, on each side and in each of a quad's two triangles;
// - the corner on the outside is where the miter puts it: along the bisector, 16 / cos(theta / 2) device px from the joint;
// - the corner on the inside is as far (16 / cos(theta / 2) px) from the joint, on the bisector's other side.
// At 152 and 170 degrees (past 2 acos(1 / 4), 151.04 degrees) every quad keeps its own normal: its corners are 16 px from the
// joint, the two quads' outside corners differ (a wedge, which the strip's pixels fill as the strip's fragments solve for
// them), and the corners of a quad's own two triangles are still the same.
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
// (the strips' constants are read from src/gl/03-carry-strip.js: STRIP_HALF_PX, the strip's half width in device px, and
// STRIP_MITER_MAX, whose limit 2 acos(1 / STRIP_MITER_MAX) degrees, TURN_MAX, the turns below and above it are set around)
const read = (re, what) => {
  const m = re.exec(fs.readFileSync(path.join(DIR, '..', '..', 'src', 'gl', '03-carry-strip.js'), 'utf8'));
  if (!m) throw new Error(`${what} is not in src/gl/03-carry-strip.js`);
  return JSON.parse(m[1]);
};
const HALF = read(/STRIP_HALF_PX = (\d+)/, 'STRIP_HALF_PX'), MITER_MAX = read(/STRIP_MITER_MAX = ([\d.]+)/, 'STRIP_MITER_MAX');
const TURN_MAX = 2 * Math.acos(1 / MITER_MAX) * 180 / Math.PI;
const TURNS = [0, 30, 90, -90, Math.floor(TURN_MAX) - 1, Math.floor(TURN_MAX) + 1, 170];
await go(`http://localhost:${PORT}/test.html?view=steps&ns=carrystripmiter${Date.now()}`);
await settled({ max: 60000, until: `!!window.GLR && !!GLR._src && typeof GLR._src.programSources === 'function'` });
info.out = await ev(`(() => { try {
  const cv = document.createElement('canvas'); cv.width = 4; cv.height = 4;
  const gl = cv.getContext('webgl2');
  if (!gl) return { err: 'no webgl2' };
  let [vsSrc] = GLR._src.programSources('carryStrip');
  // (the chain's mapPoint is made a call of a stand-in: the lip's joint j, found from |z| = exp(j) as uStripR (1, exp(8)) in 8
  // segments places it, is at the sum of j chords of 40 px, the chord's direction turned by theta from one to the next, as the
  // closed form 40 (1 - exp(i j theta)) / (1 - exp(i theta)) for theta not 0)
  const N = 8, NAME = /vec2\\s+mapPoint\\s*\\(\\s*vec2\\s+s\\s*\\)\\s*\\{/;
  if (!NAME.test(vsSrc)) return { err: 'no mapPoint in the vertex stage' };
  const stand = 'uniform float uTurn;\\nvec2 synthMap(vec2 z) {\\n  float j = floor(log(length(z)) + 0.5);\\n  if (abs(uTurn) < 1e-9) return vec2(40.0 * j, 0.0);\\n  float c = cos(uTurn * j), s = sin(uTurn * j);\\n  vec2 e = vec2(cos(uTurn), sin(uTurn)), den = vec2(1.0 - e.x, -e.y), num = 40.0 * vec2(1.0 - c, -s);\\n  return vec2(num.x * den.x + num.y * den.y, num.y * den.x - num.x * den.y) / dot(den, den);\\n}\\nvec2 mapPoint(vec2 s) { return synthMap(s); }\\nvec2 mapPointChain(vec2 s) {';
  vsSrc = vsSrc.replace(NAME, () => stand);
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const P = gl.createProgram();
  gl.attachShader(P, sh(gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(P, sh(gl.FRAGMENT_SHADER, '#version 300 es\\nprecision highp float; out vec4 o; void main() { o = vec4(0.0); }'));
  gl.transformFeedbackVaryings(P, ['gl_Position'], gl.INTERLEAVED_ATTRIBS);
  gl.linkProgram(P);
  if (!gl.getProgramParameter(P, gl.LINK_STATUS)) return { err: gl.getProgramInfoLog(P) };
  gl.useProgram(P);
  const loc = (n) => gl.getUniformLocation(P, n);
  // (device px = the place itself: uCenter 0, uScale 2 / uPx)
  gl.uniform2f(loc('uCenter'), 0, 0); gl.uniform2f(loc('uCenterLo'), 0, 0); gl.uniform2f(loc('uScale'), 0.002, 0.002); gl.uniform2f(loc('uPx'), 1000, 1000);
  gl.uniform1f(loc('uStripTh'), 0); gl.uniform1f(loc('uStripSide'), 1); gl.uniform2f(loc('uStripR'), 1, Math.exp(N)); gl.uniform1i(loc('uStripN'), N); gl.uniform1f(loc('uStripLim'), 1e4);
  const M = 6 * N, buf = gl.createBuffer();
  gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, buf); gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, M * 16, gl.STREAM_READ);
  const tf = gl.createTransformFeedback(); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, tf);
  gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, buf);
  const run = (deg) => {
    gl.uniform1f(loc('uTurn'), deg * Math.PI / 180);
    gl.enable(gl.RASTERIZER_DISCARD); gl.beginTransformFeedback(gl.POINTS);
    gl.drawArrays(gl.POINTS, 0, M);
    gl.endTransformFeedback(); gl.disable(gl.RASTERIZER_DISCARD);
    const out = new Float32Array(M * 4); gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, out);
    return Array.from(out);
  };
  const rows = {};
  for (const deg of ${JSON.stringify(TURNS)}) rows[deg] = run(deg);
  return { rows, err: gl.getError() };
} catch (e) { return { err: String(e && e.message || e).slice(0, 400) }; } })()`);
const o = info.out;
if (!ok('the strip vertex stage compiles with the stand-in map and draws', o && !o.err && o.rows, o)) return { pass: false, fails, info };
ok('control: some corner is placed (not the off-screen corner of a collapsed segment)', o.rows[30].some((v, i) => i % 4 === 0 && Math.abs(v) < 1), o.rows[30].slice(0, 8));
const f32 = (a) => new Float32Array(a);
const bits = (v) => Array.from(new Uint32Array(f32(v).buffer));
const corner = (rows, k) => rows.slice(4 * k, 4 * k + 2);
const same = (a, b) => bits(a).join() === bits(b).join();
// (gl_Position is in clip space: device px over half the pane, 500)
const N = 8, PX = 500;
for (const deg of TURNS) {
  const rows = o.rows[deg], th = deg * Math.PI / 180, miterOk = Math.abs(deg) < TURN_MAX;
  // (a quad's (-) corners are on the right of its chord, its (+) corners on the left: the chords turn left for theta > 0, and then
  // the right is the turn's outside and the left its inside; for theta < 0 they turn right and the sides swap)
  const joints = [];
  for (let j = 1; j < N; j++) {
    const e = 6 * (j - 1), s = 6 * j;   // the corners of segment j - 1's end, and of segment j's start
    const minus = { A: corner(rows, e + 1), B: corner(rows, s + 0) }, plus = { A: corner(rows, e + 2), B: corner(rows, s + 5) };
    // (a corner a quad's two triangles both set: the same to the bit)
    const twins = same(corner(rows, e + 2), corner(rows, e + 4)) && same(corner(rows, s + 0), corner(rows, s + 3));
    const inside = deg < 0 ? minus : plus, outside = deg < 0 ? plus : minus;   // (a left turn: the inside is on the left, the + side)
    joints.push({ j, outA: outside.A, outB: outside.B, inA: inside.A, inB: inside.B, twins });
  }
  const dist = (p, j) => { const jp = (() => { // the joint's place, from the chord sum
      let x = 0, y = 0; for (let i = 0; i < j; i++) { x += 40 * Math.cos(th * i); y += 40 * Math.sin(th * i); } return [x, y]; })(); return Math.hypot(p[0] * PX - jp[0], p[1] * PX - jp[1]); };
  const tag = `theta ${deg}`;
  ok(`${tag}: a quad's two triangles set a corner the same`, joints.every((q) => q.twins), joints);
  if (miterOk) {
    ok(`${tag}: the two quads' outside corners at every joint are the same to the bit`, joints.every((q) => same(q.outA, q.outB)), joints.map((q) => [q.outA, q.outB]));
    ok(`${tag}: the two quads' inside corners at every joint are the same to the bit`, joints.every((q) => same(q.inA, q.inB)), joints.map((q) => [q.inA, q.inB]));
    const want = HALF / Math.cos(th / 2);
    ok(`${tag}: the outside corner is ${want.toFixed(3)} px from the joint (the miter)`, joints.every((q) => Math.abs(dist(q.outA, q.j) - want) < 2e-3 * want + 1e-3), joints.map((q) => dist(q.outA, q.j)));
    ok(`${tag}: the inside corner is as far`, joints.every((q) => Math.abs(dist(q.inA, q.j) - want) < 2e-3 * want + 1e-3), joints.map((q) => dist(q.inA, q.j)));
  } else {
    ok(`${tag}: past the miter limit each quad's own normal: every corner is ${HALF} px from its joint`, joints.every((q) => [q.outA, q.outB, q.inA, q.inB].every((p) => Math.abs(dist(p, q.j) - HALF) < 1e-3)), joints.map((q) => [dist(q.outA, q.j), dist(q.outB, q.j)]));
    ok(`${tag}: the two quads' outside corners differ (the wedge)`, joints.every((q) => !same(q.outA, q.outB) && Math.hypot(q.outA[0] - q.outB[0], q.outA[1] - q.outB[1]) * PX > 1), joints.map((q) => [q.outA, q.outB]));
  }
}
return { pass: fails.length === 0, fails, info: { err: o.err } };
