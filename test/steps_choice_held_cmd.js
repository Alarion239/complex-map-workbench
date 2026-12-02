// The steps view's choices made while a loaded chain waits to be adopted (#2892, #2919): an example brings its own view,
// which the steps view adopts at its next frame (svCheck, svAdopt: the colour plane, the scope and the surface from
// Views.svOf, the thread on plane 0). The example is loaded and a choice made in the same task, so it comes before that
// frame, as on a page whose frames come late:
// - control: each example opened alone takes its own scope: Strip to disc (X → Y with a region) Inside regions, the
//   Mountain King (Phase) Everywhere;
// - a scope chosen right after the load, through the hook (__cmwSteps({ scope })) or the Scope switch (.sv-scope), is
//   the one shown once the example is adopted, for each example (the other scope than its own);
// - a scope chosen before the load, on the chain shown then and adopted with it, gives way to the example's own;
// - the surface: the Sphere chosen through the hook right after the load is kept, and chosen before the load gives way
//   (each example opens on the Plane);
// - on the Mountain King: the colour plane chosen (svSetT, through the hook), a plane pressed (svGo), and a tour step's
//   look (the tour's svPlace: plane, colour plane, surface and scope) right after the load are kept; a plane and a
//   colour plane chosen before the load give way to the example's own (plane 0, its last plane).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the views shard (ci/browser_shards.js)
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
await view(1200, 800, false, false);
const names = exampleNames();
const EX = { strip: names.indexOf('Strip to disc'), king: names.indexOf('In the Hall of the Mountain King') };
ok('the Strip to disc and the Mountain King examples are found', EX.strip >= 0 && EX.king >= 0, names.length);
const open = async () => {
  await go(`http://localhost:${PORT}/test.html?view=steps&lang=en&ns=sc${Date.now()}`);
  await settled({ max: 30000, until: 'typeof __cmwExample === "function" && typeof __cmwSteps === "function" && !!document.querySelector(".sv-scope")' });
};
// example ex loaded, then `after` run in the same task: the scope (or the surface, key) once the example is adopted
const loadThen = async (ex, after = '', key = 'scope') => {
  await ev(`__cmwExample(${ex}); ${after} 1`);
  await adopted();
  await settled({ max: 30000, panes: false });
  return ev(`__cmwSteps().${key}`);
};
const other = (s) => (s === 'in' ? 'all' : 'in');
const own = {};
const ownSurf = {};
for (const k of ['strip', 'king']) { await open(); own[k] = await loadThen(EX[k]); ownSurf[k] = await ev('__cmwSteps().surf'); }
info.own = own; info.ownSurf = ownSurf;
ok('control: both examples open on the Plane', ownSurf.strip === 'plane' && ownSurf.king === 'plane', ownSurf);
ok('control: Strip to disc opens on Inside regions and the Mountain King on Everywhere', own.strip === 'in' && own.king === 'all', own);
for (const k of ['strip', 'king']) {
  const want = other(own[k]);
  await open();
  const hook = await loadThen(EX[k], `__cmwSteps({ scope: '${want}' });`);
  await open();
  const sw = await loadThen(EX[k], `document.querySelector('.sv-scope button[data-v="${want}"]').click();`);
  // (chosen and adopted on the page's own chain first, then the example loaded alone)
  await open();
  await ev(`__cmwSteps({ scope: '${want}' }); 1`);
  await adopted();
  await settled({ max: 30000, panes: false });
  const before = await loadThen(EX[k]);
  info[k] = { own: own[k], want, hook, sw, before };
  ok(`${k}: the scope chosen through the hook right after the load (${want}) is kept once the example is adopted`, hook === want, info[k]);
  ok(`${k}: the scope chosen on the Scope switch right after the load (${want}) is kept once the example is adopted`, sw === want, info[k]);
  ok(`${k}: a scope chosen before the load gives way to the example's own (${own[k]})`, before === own[k], info[k]);
  await open();
  const surf = await loadThen(EX[k], "__cmwSteps({ surf: 'sphere' });", 'surf');
  await open();
  await ev("__cmwSteps({ surf: 'sphere' }); 1");
  await adopted();
  await settled({ max: 30000, panes: false });
  const surfBefore = await loadThen(EX[k], '', 'surf');
  info[k].surf = { chosen: surf, before: surfBefore };
  ok(`${k}: the Sphere chosen right after the load is kept once the example is adopted`, surf === 'sphere', info[k].surf);
  ok(`${k}: the Sphere chosen before the load gives way to the example's own surface (${ownSurf[k]})`, surfBefore === ownSurf[k], info[k].surf);
}
// (the Mountain King: what it opens on, then each choice made right after the load)
const read = '({ i: __cmwSteps().i, T: __cmwSteps().T, scope: __cmwSteps().scope, surf: __cmwSteps().surf, planes: __cmwSteps().planes })';
const loadRead = async (after) => {
  await ev(`__cmwExample(${EX.king}); ${after} 1`);
  await adopted();
  await settled({ max: 30000, panes: false });
  return ev(read);
};
await open();
const kOwn = await loadRead('');
info.kingOwn = kOwn;
ok('control: the Mountain King opens on plane 0, coloured from its last plane, with more than two planes', kOwn.i === 0 && kOwn.planes.length > 2 && kOwn.T === kOwn.planes[kOwn.planes.length - 1], kOwn);
const first = kOwn.planes[0];
await open();
const kT = await loadRead('__cmwSteps({ T: __cmwSteps().planes[0] });');
await open();
const kGo = await loadRead('__cmwSteps({ go: 1, now: true });');
await open();
const kTour = await loadRead(`__tourApi.svPlace({ i: 1, T: 0, surf: 'sphere', scope: '${other(own.king)}' });`);
await open();
await ev('__cmwSteps({ go: 1, now: true }); __cmwSteps({ T: __cmwSteps().planes[0] }); 1');
await adopted();
await settled({ max: 30000, panes: false });
const kBefore = await loadRead('');
Object.assign(info, { kingT: kT, kingGo: kGo, kingTour: kTour, kingBefore: kBefore });
ok('king: the colour plane chosen right after the load (the first plane) is kept once the example is adopted', kT.T === first, kT);
ok('king: a plane pressed right after the load (plane 1) is kept once the example is adopted', kGo.i === 1, kGo);
ok('king: a tour step\'s look right after the load (plane 1, coloured from the first plane, the Sphere, the other scope) is kept', kTour.i === 1 && kTour.T === first && kTour.surf === 'sphere' && kTour.scope === other(own.king), kTour);
ok('king: a plane and a colour plane chosen before the load give way to the example\'s own (plane 0, its last plane)', kBefore.i === 0 && kBefore.T === kOwn.T, kBefore);
return { pass: fails.length === 0, fails, info };
