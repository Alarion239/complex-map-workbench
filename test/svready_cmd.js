// svReady() (#1157): the steps view's gauge of what a glide of the current chain still needs. With every link held
// (?glhold, GLR.holdLinks) it is not ready and its total is above 0; after the release it becomes ready, and a step
// added takes it back to not ready until the prestart has run again, and so does a lost and restored WebGL context, after
// which the left pane draws its plane again. A static program the prestart starts counts in the gauge, and a restore onto a
// context without KHR_parallel_shader_compile (as Chrome may restore on SwiftShader after a GPU process's crash) leaves
// none of the lost context's counted: the gauge reads ready again within the bound, as it does after a restore onto a context
// with parallel compile when a static program was asked for only before the loss. A command file for a CDP daemon:
// <runner> test/svready_cmd.js
const { planePixels } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'plane_pixels.js'), 'utf8'));
const READY_MS = 40000;   // (the bound on each wait for the gauge to read ready)
// (the shown plane's coloured pixels: the carried colour's, not the grey of the background, the grid or the rulers)
const colouredPixels = () => planePixels('', '(r, g, b) => Math.max(r, g, b) - Math.min(r, g, b) > 40');
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
await view(1440, 900, false);
const ns = 'svr' + Date.now();
await load(ns, {});
await ev('(__cmwExample(1), 1)');
const base = await ev('location.origin');
await go(`${base}/test.html?ns=${ns}&glhold&view=steps`);
// (the app up: its panes stay compiling while the links are held)
await settled({ max: 30000, panes: false, until: 'typeof __cmwSteps === "function" && typeof GLR === "object" && GLR.ok && __cmwSteps().on' });
await ev('(__cmwSteps({ go: 99, now: true }), 1)');
await settled({ max: 30000, only: true, until: '__cmwSteps().ready.total > 0' });
const held = await ev('__cmwSteps().ready');
info.held = held;
ok('with the links held: not ready', held && held.ready === false, held);
ok('with the links held: total above 0', held && held.total > 0, held);
ok('with the links held: the programs are not all done', held && held.parts.programs && held.parts.programs.done < held.parts.programs.total, held && held.parts);
await ev('(GLR.holdLinks(false), 1)');
await settled({ max: READY_MS, only: true, until: '__cmwSteps().ready.ready === true' });
const rel = await ev('__cmwSteps().ready');
info.released = rel;
ok('after the release: ready', rel && rel.ready === true && rel.done === rel.total && rel.total > 0, rel);
await ev('(__cmwAddStep("joukowski", {}), 1)');
const edited = await ev('__cmwSteps().ready');
info.edited = edited;
ok('a step added: not ready until the prestart has run again', edited && edited.ready === false, edited);
await settled({ max: READY_MS, only: true, until: '__cmwSteps().ready.ready === true' });
const again = await ev('__cmwSteps().ready');
info.again = again;
ok('the prestart ran again: ready', again && again.ready === true, again);
// a lost and restored context: every program and the warm draw are gone with it, so the gauge reads ready again only
// once the prestart has run again on the restored context, and the plane is drawn as before
const shown = await colouredPixels();
info.shown = shown;
await ev('(window.__svrLose = GLR.gl.getExtension("WEBGL_lose_context"), __svrLose.loseContext(), 1)');
await settled({ max: 10000, only: true, until: '!GLR.ok' });
await ev('(__svrLose.restoreContext(), 1)');
await settled({ max: READY_MS, only: true, until: 'GLR.ok && __cmwSteps().ready.ready === true' });
const restored = await ev('__cmwSteps().ready');
info.restored = restored;
ok('a lost and restored context: ready within the bound', restored && restored.ready === true, restored);
await settled({ max: 20000, until: '!__cmwSteps().anim' });
const redrawn = await colouredPixels();
info.redrawn = redrawn;
ok('a lost and restored context: the plane is drawn again', shown.n > 0 && redrawn.n >= 0.9 * shown.n && redrawn.n <= 1.1 * shown.n, { shown, redrawn });
// a static program the prestart starts counts in the gauge (here a Landscape pass, not asked for before). Programs start in the
// background only with KHR_parallel_shader_compile, which this renderer has not: a stand-in for it reports each link
// done 500 ms after its first poll
await send('Page.enable', {});
await send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
  const seen = new WeakMap();
  const ge = WebGL2RenderingContext.prototype.getExtension;
  window.__svrOwn = { getExtension: ge, getProgramParameter: WebGL2RenderingContext.prototype.getProgramParameter };
  WebGL2RenderingContext.prototype.getExtension = function (n) { return n === 'KHR_parallel_shader_compile' ? { COMPLETION_STATUS_KHR: 0x91B1 } : ge.call(this, n); };
  const gp = WebGL2RenderingContext.prototype.getProgramParameter;
  WebGL2RenderingContext.prototype.getProgramParameter = function (p, n) {
    if (n === 0x91B1) { if (!seen.has(p)) seen.set(p, performance.now()); return performance.now() - seen.get(p) > 500; }
    return gp.call(this, p, n);
  };
})();` });
await nav(`${base}/test.html?ns=${ns}&view=steps`);
await settled({ max: 30000, only: true, until: 'typeof __cmwSteps === "function" && typeof GLR === "object" && GLR.ok && __cmwSteps().on && __cmwSteps().ready.ready === true' });
const st0 = await ev('GLR.progStatus().total');
await ev('(GLR.prestart(["landLv"]), 1)');
const st1 = await ev('GLR.progStatus().total');
ok('a static program started by the prestart counts in the programs', st1 === st0 + 1, { st0, st1 });
// (the context lost and restored under the stand-in: the restored context has parallel compile, and the static program asked
// for only before the loss, landLv, which nothing asks for again, is not counted)
await settled({ max: READY_MS, only: true, until: '__cmwSteps().ready.ready === true' });
await ev('(window.__svrLose = GLR.gl.getExtension("WEBGL_lose_context"), __svrLose.loseContext(), 1)');
await settled({ max: 10000, only: true, until: '!GLR.ok' });
await ev('(__svrLose.restoreContext(), 1)');
await settled({ max: READY_MS, only: true, until: 'GLR.ok && __cmwSteps().ready.ready === true' });
const pc = info.restoredParallel = await ev('({ parallelCompile: GLR.parallelCompile, ready: __cmwSteps().ready, programs: GLR.progStatus(), statics: GLR.staticWanted() })');
ok('a restore onto a context with parallel compile: control: the restored context has it', pc.parallelCompile === true, pc);
ok('a restore onto a context with parallel compile: a static program asked for only before the loss is not counted', !pc.statics.includes('landLv'), pc.statics);
ok('a restore onto a context with parallel compile: ready within the bound', pc.ready && pc.ready.ready === true, pc);
// (the stand-in taken out, the browser's own functions back, and the context lost and restored: the restored context has no
// parallel compile, so prestart starts nothing on it, and the programs the lost context's prestarts asked for are not counted)
await settled({ max: READY_MS, only: true, until: '__cmwSteps().ready.ready === true' });
await ev('(Object.assign(WebGL2RenderingContext.prototype, window.__svrOwn), __svrLose.loseContext(), 1)');
await settled({ max: 10000, only: true, until: '!GLR.ok' });
await ev('(__svrLose.restoreContext(), 1)');
await settled({ max: READY_MS, only: true, until: 'GLR.ok && __cmwSteps().ready.ready === true' });
const noPc = info.restoredNoParallel = await ev('({ parallelCompile: GLR.parallelCompile, ready: __cmwSteps().ready, programs: GLR.progStatus(), statics: GLR.staticWanted() })');
ok('a restore onto a context without parallel compile: control: the restored context has none', noPc.parallelCompile === false, noPc);
ok('a restore onto a context without parallel compile: no static program is counted (prestart starts none on it)', noPc.statics.length === 0, noPc.statics);
ok('a restore onto a context without parallel compile: ready within the bound', noPc.ready && noPc.ready.ready === true, noPc);
const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, nfails: fails.length, fails: fails.slice(0, 30), info };
