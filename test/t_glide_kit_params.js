'use strict';
// tools/glide_kit.js's COUNT counts as getParameter only the reads that go to the GPU process, and every read as
// getParameterAll; WORK counts the first kind per frame as gp (the names PAGE_SIDE_PARAMS lacks), and the getError and
// checkFramebufferStatus calls as err and fbs. This installs each on a stand-in WebGL2 context, whose names carry
// WebGL2's own values, and checks that a read of the colour write mask or the scissor box is counted, a texture-binding
// read is not, COUNT counts isEnabled, a getError or checkFramebufferStatus call in a recorded frame turns
// ci/glide_ratchet.js's check red, a GPU_DISJOINT_EXT read (the timer poll's, as many as the
// timing results that arrive) is counted on its own and kept out of gp, every read reaches the context unchanged, and
// each page-side name is a WebGL2 name.
// Run: node test/t_glide_kit_params.js
const vm = require('vm');
const kit = require('../tools/glide_kit.js');
const ratchet = require('../ci/glide_ratchet.js');
const COUNT = kit.COUNT, WORK = kit.WORK, PAGE_SIDE_PARAMS = kit.PAGE_SIDE_PARAMS || [];
// EXT_disjoint_timer_query's value (not a WebGL2RenderingContext name)
const GPU_DISJOINT_EXT = 0x8FBB;

// WebGL2's values of the names read here
const GL = {
  ARRAY_BUFFER_BINDING: 0x8894, ELEMENT_ARRAY_BUFFER_BINDING: 0x8895, COPY_READ_BUFFER_BINDING: 0x8F36, COPY_WRITE_BUFFER_BINDING: 0x8F37,
  PIXEL_PACK_BUFFER_BINDING: 0x88ED, PIXEL_UNPACK_BUFFER_BINDING: 0x88EF, UNIFORM_BUFFER_BINDING: 0x8A28,
  TRANSFORM_FEEDBACK_BUFFER_BINDING: 0x8C8F, TRANSFORM_FEEDBACK_BINDING: 0x8E25, VERTEX_ARRAY_BINDING: 0x85B5,
  FRAMEBUFFER_BINDING: 0x8CA6, READ_FRAMEBUFFER_BINDING: 0x8CAA, RENDERBUFFER_BINDING: 0x8CA7, TEXTURE_BINDING_2D: 0x8069,
  TEXTURE_BINDING_3D: 0x806A, TEXTURE_BINDING_CUBE_MAP: 0x8514, TEXTURE_BINDING_2D_ARRAY: 0x8C1D, SAMPLER_BINDING: 0x8919,
  ACTIVE_TEXTURE: 0x84E0, CURRENT_PROGRAM: 0x8B8D, VIEWPORT: 0x0BA2, UNPACK_ALIGNMENT: 0x0CF5, UNPACK_FLIP_Y_WEBGL: 0x9240,
  MAX_TEXTURE_SIZE: 0x0D33, RENDERER: 0x1F01,
  COLOR_WRITEMASK: 0x0C23, SCISSOR_BOX: 0x0C10, DEPTH_WRITEMASK: 0x0B72, BLEND: 0x0BE2, TRANSFORM_FEEDBACK_ACTIVE: 0x8E24,
};
const ROUND_TRIP = ['COLOR_WRITEMASK', 'SCISSOR_BOX', 'DEPTH_WRITEMASK', 'BLEND', 'TRANSFORM_FEEDBACK_ACTIVE'];

const reads = [];
function Ctx() {}
Object.assign(Ctx.prototype, GL);
Ctx.prototype.getParameter = function (p) { reads.push(p); return 'v' + p; };
Ctx.prototype.isEnabled = () => false;
const page = { requestAnimationFrame: () => 0, WebGL2RenderingContext: Ctx };
page.window = page;
vm.runInNewContext(COUNT, page);
const g = new Ctx(), C = page.__glc;

let fails = 0, n = 0;
const ok = (c, msg, got) => { n++; if (!c) { fails++; console.log('FAIL', msg, got === undefined ? '' : JSON.stringify(got)); } };
const count = (name) => { const was = [C.getParameter, C.getParameterAll]; const v = g.getParameter(GL[name]); return [C.getParameter - was[0], C.getParameterAll - was[1], v]; };

ok(PAGE_SIDE_PARAMS.every((k) => k in GL), `page-side names that are not WebGL2 names: ${PAGE_SIDE_PARAMS.filter((k) => !(k in GL)).join(', ')}`);
for (const k of ROUND_TRIP) {
  ok(!PAGE_SIDE_PARAMS.includes(k), `${k} goes to the GPU process, but is listed as page-side`);
  const [rt, all] = count(k);
  ok(rt === 1 && all === 1, `a ${k} read counts in getParameter and getParameterAll (got ${rt}, ${all})`);
}
for (const k of PAGE_SIDE_PARAMS) {
  const [rt, all] = count(k);
  ok(rt === 0 && all === 1, `a ${k} read counts only in getParameterAll (got ${rt}, ${all})`);
}
ok(kit.GPU_DISJOINT_EXT === GPU_DISJOINT_EXT, `glide_kit's GPU_DISJOINT_EXT is the extension's value (got ${kit.GPU_DISJOINT_EXT})`);
const dj0 = [C.getParameter, C.getParameterAll, C.disjointReads];
g.getParameter(GPU_DISJOINT_EXT);
ok(C.getParameter === dj0[0] && C.getParameterAll === dj0[1] + 1 && C.disjointReads === dj0[2] + 1, `a GPU_DISJOINT_EXT read counts in disjointReads and getParameterAll, not getParameter (got ${C.getParameter - dj0[0]}, ${C.getParameterAll - dj0[1]}, ${C.disjointReads - dj0[2]})`);
const en0 = C.isEnabled;
g.isEnabled(GL.BLEND);
ok(C.isEnabled === en0 + 1, `COUNT counts an isEnabled call (got ${C.isEnabled - en0})`);
const [tex, texAll, v] = count('TEXTURE_BINDING_2D');
ok(tex === 0 && texAll === 1, `a TEXTURE_BINDING_2D read counts only in getParameterAll (got ${tex}, ${texAll})`);
ok(v === 'v' + GL.TEXTURE_BINDING_2D && reads[reads.length - 1] === GL.TEXTURE_BINDING_2D, 'the read reaches the context and its value comes back');

// WORK, on a context of its own: a recorded frame's gp
function Ctx2() {}
Object.assign(Ctx2.prototype, GL);
Ctx2.prototype.getParameter = (p) => 'v' + p;
Ctx2.prototype.getError = () => 0;
Ctx2.prototype.checkFramebufferStatus = () => 0x8CD5;
const page2 = { requestAnimationFrame: () => 0, WebGL2RenderingContext: Ctx2 };
page2.window = page2;
vm.runInNewContext(WORK, page2);
const W = page2.__gw, g2 = new Ctx2();
W.on = true;
for (const k of ['COLOR_WRITEMASK', 'SCISSOR_BOX', 'TEXTURE_BINDING_2D', 'FRAMEBUFFER_BINDING', 'VIEWPORT']) g2.getParameter(GL[k]);
g2.getParameter(GPU_DISJOINT_EXT);
ok(W.cur.gp === 2, `WORK counts the colour write mask and scissor box reads in gp, and not the page-side ones or GPU_DISJOINT_EXT (got ${W.cur.gp})`);
W.on = false;
g2.getParameter(GL.COLOR_WRITEMASK);
ok(W.cur.gp === 2, 'WORK counts no read while it is not recording');

// err and fbs: a recorded frame's getError and checkFramebufferStatus calls, and what the ratchet makes of them
const frame = () => JSON.parse(JSON.stringify(W.cur));
W.cur.gp = 0;
W.on = true;
const clean = frame();
g2.getError(); g2.checkFramebufferStatus(0x8D40); g2.checkFramebufferStatus(0x8D40);
ok(W.cur.err === 1 && W.cur.fbs === 2, `WORK counts a frame's getError calls in err and its checkFramebufferStatus calls in fbs (got ${W.cur.err}, ${W.cur.fbs})`);
const hit = frame();
W.on = false;
g2.getError(); g2.checkFramebufferStatus(0x8D40);
ok(W.cur.err === 1 && W.cur.fbs === 2, 'WORK counts no getError or checkFramebufferStatus call while it is not recording');
// (an entry made from frames without them, as the checked-in entries are: no err or fbs)
const entryOf = (f) => { const m = ratchet.summarize([f, f]); delete m.err; delete m.fbs; return m; };
const R = 'stand-in', base = { renderers: { [R]: { clock: ratchet.CLOCK, reps: ratchet.REPS, scenes: { pull: entryOf(clean) } } } };
const check = (f) => ratchet.compare(base, { renderer: R, clock: ratchet.CLOCK, reps: ratchet.REPS, scenes: { pull: ratchet.summarize([f, f]) } });
ok(!check(clean).rises.length, 'the check passes a frame with no getError or checkFramebufferStatus call', check(clean).rises);
const red = check(hit).rises.map((x) => x.key).sort().join();
ok(red === 'err,fbs', `a getError and a checkFramebufferStatus call in a moving frame turn the check red on err and fbs (rose: ${red})`);
console.log(`${fails ? 'FAIL' : 'ok'}: ${n - fails} of ${n} checks`);
process.exit(fails ? 1 : 0);
