// Unit checks of ci/impact.js, the tier and the jobs of the Gate a change can affect (ci/README.md, CI tiers): each
// tier, the same-build short-circuit, the label/event override, and the fallback for a path the map does not know.
//   node test/t_impact.js
const { select, rowOf, globRe, MAP, AREAS, CHIP, GL_UNIFORM, GLSL_JOBS, GLSL_CORE_JOBS, suitesOfPlan } = require('../ci/impact.js');
const { SHARDS, suitesOf } = require('../ci/browser_shards.js');
const { PAGES } = require('../ci/glsl.js');
let n = 0, fails = 0;
const ok = (name, c, info) => { n++; if (!c) { fails++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info)); } };
const ALL = SHARDS.filter((s) => suitesOf(s.id).length).map((s) => s.id);
const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
const nothing = (p) => !p.browser.length && !p.glsl.length && !p.quality.length && !p.perf;
// (the Linux GLSL jobs: the glsl page in LINUX_GLSL_PARTS, adv, inverse and dh whole)
const LINUX_GLSL_PARTS = '1/2,2/2', LINUX_N = 5;

// the globs
ok('glob: * stays in a directory', globRe('src/*.js').test('src/a.js') && !globRe('src/*.js').test('src/a/b.js'));
ok('glob: ** crosses directories', globRe('notes/**').test('notes/i18n/x/y.md') && globRe('**/*.md').test('README.md') && globRe('**/*.md').test('a/b/C.md'));
ok('glob: {a,b} and {,s}', globRe('src/{sound,seasong}.js').test('src/seasong.js') && globRe('ci/perf_shard{,s}.js').test('ci/perf_shards.js') && globRe('ci/perf_shard{,s}.js').test('ci/perf_shard.js') && !globRe('src/{sound,seasong}.js').test('src/soundx.js'));
ok('glob: a dot is a dot', !globRe('build.py').test('buildxpy'));
// every area names real shards, every row's effect is known
const ids = new Set(SHARDS.map((s) => s.id));
ok('every area names shards of ci/browser_shards.js', Object.values(AREAS).flat().every((id) => ids.has(id)), Object.values(AREAS).flat().filter((id) => !ids.has(id)));
ok('every GLSL job is a page of ci/glsl.js', GLSL_JOBS.concat(GLSL_CORE_JOBS).every((j) => PAGES.some((p) => p.id === j.page)) && GLSL_JOBS.length === 14 + LINUX_N && GLSL_CORE_JOBS.length === 9 + LINUX_N);
// (GLSL tiers: Windows runs the core tier unless --glsl-deep, macOS every chain always, Linux (SwiftShader) the core
// tier always)
const linux = (jobs) => jobs.filter((j) => j.os === 'ubuntu-latest');
ok('the core jobs: Windows core (glsl in quarters, adv, inverse), macOS all, Linux core', GLSL_CORE_JOBS.every((j) => j.tier === (j.os === 'macos-latest' ? 'all' : 'core')) && GLSL_CORE_JOBS.filter((j) => j.page === 'glsl' && j.os === 'windows-latest').map((j) => j.part).join() === '1/4,2/4,3/4,4/4');
ok('the deep jobs: every chain on Windows and macOS', GLSL_JOBS.every((j) => j.tier === (j.os === 'ubuntu-latest' ? 'core' : 'all')));
// (Chrome's own SwiftShader, no CMW_ANGLE: the same Linux jobs in both lists, every page, glsl in halves)
for (const [name, jobs] of [['core', GLSL_CORE_JOBS], ['deep', GLSL_JOBS]]) {
  const L = linux(jobs);
  ok(`the ${name} jobs: Linux (SwiftShader) runs every page's core tier`, L.length === LINUX_N && L.every((j) => j.tier === 'core' && !j.sections)
    && L.filter((j) => j.page === 'glsl').map((j) => j.part).join() === LINUX_GLSL_PARTS && same(L.filter((j) => j.page !== 'glsl').map((j) => j.page + ' ' + j.part), ['adv 1/1', 'inverse 1/1', 'dh 1/1']), L);
}
{
  // (the Gate's GLSL job: Chrome on Linux needs --no-sandbox there, and no CMW_ANGLE, so that Chrome picks SwiftShader)
  const y = require('fs').readFileSync(require('path').join(__dirname, '..', '.github/workflows/gate.yml'), 'utf8');
  const job = (y.split(/\n {2}glsl:\n/)[1] || '').split(/\n {2}\w[\w-]*:\n/)[0];
  ok('gate.yml: the GLSL job gives Chrome --no-sandbox on Linux', /CMW_CHROME_ARGS: \$\{\{ startsWith\(matrix\.os, 'ubuntu'\) && '--no-sandbox' \|\| '' \}\}/.test(job), job.slice(0, 300));
  ok('gate.yml: the GLSL job sets no CMW_ANGLE (SwiftShader on Linux, the platform\'s compiler elsewhere)', job.length > 0 && !/CMW_ANGLE:/.test(job));
}
ok('every row has an effect', MAP.every(([g, e]) => typeof g === 'string' && e && Object.keys(e).length));

// T0
for (const f of ['README.md', 'ROADMAP.md', 'plan/snapping-and-railing.md', 'notes/sound/x.md', 'test/t_parse.js', 'package.json', 'types/app.d.ts', 'test/regress/README.md']) {
  const p = select([f]);
  ok(`T0: ${f}`, p.tier === 'T0' && nothing(p), p);
}
ok('T0: a unit test helper used only by unit tests', select(['test/constr_core_tests.js']).tier === 'T0');
ok('T0: an excluded suite runs nowhere here', select(['test/inv_bench_cmd.js']).tier === 'T0');

// T1
const tour = select(['src/tour.js']);
ok('T1: src/tour.js -> the tour shards and smoke', tour.tier === 'T1' && same(tour.browser, [...AREAS.tour, 'smoke']) && !tour.glsl.length && !tour.quality.length && !tour.perf, tour);
const ph = select(['src/phone.css', 'src/phone.js'], { linesOf: () => ['.ph .top-bar { gap: 8px; }'] });
ok('T1: src/phone.* -> the phone shards', ph.tier === 'T1' && same(ph.browser, [...AREAS.phone, ...AREAS.layout, 'smoke']), ph.browser);
ok('T1: src/figure/ (figure.js in parts) -> export and images', same(select(['src/figure/03-views.js']).browser, [...AREAS.export, 'smoke']));
ok('T1: sound and the sea song', same(select(['src/sound.js', 'src/seasong.js']).browser, ['sound', 'smoke']));
ok('T1: src/sound/ (sound.js in parts) -> sound', same(select(['src/sound/03-lifecycle-cues.js']).browser, ['sound', 'smoke']));
ok('T1: constructions -> perp, constructions, ux165-1 (the rail)', same(select(['src/constr.js', 'src/construct.js']).browser, ['perp', 'constructions', 'ux165-1', 'smoke']));
ok('T1: constr.js\'s modules (issue #20) -> the same as constr.js', ['src/constrpoc.js', 'src/constrortho.js'].every((f) => same(select([f]).browser, select(['src/constr.js']).browser) && same(select([f]).glsl, select(['src/constr.js']).glsl)));
ok('T1: src/construct/ (construct.js in parts) -> the constructions shards', same(select(['src/construct/03-picks.js']).browser, ['perp', 'constructions', 'ux165-1', 'smoke']));
// (the draft chip: a change to its overlay, or to a line of its CSS, runs the suites that read it, wherever they are;
// phone_hint_globe's classic rows read the folded chip in misc-3, which no area names)
{
  const CHIP_SUITES = ['phone_hint_globe_cmd.js', 'phone_chip_room_cmd.js', 'phone_tall_bar_keys_cmd.js', 'phone_toast_lane_cmd.js', 'phone_chip_words_cmd.js', 'chip_clamp_cmd.js', 'constr_cmd.js', 'perp_cmd.js', 'touch_cmd.js'];
  const shardsOf = (f) => SHARDS.filter((s) => suitesOf(s.id).some((e) => e.split('#')[0] === f)).map((s) => s.id);
  const want = [...new Set(CHIP_SUITES.flatMap(shardsOf))], missing = (p) => want.filter((id) => !p.browser.includes(id));
  ok('the chip area holds the shard of each suite that reads the chip (misc-3 among them)', want.includes('misc-3') && want.every((id) => (AREAS.chip || []).includes(id)), { want, chip: AREAS.chip });
  const overlay = select(['src/construct/04-chip-overlay.js']);
  ok('T1: src/construct/04-chip-overlay.js -> the constructions shards and the chip suites\' shards', same(overlay.browser, [...new Set([...AREAS.constructions, ...(AREAS.chip || [])]), 'smoke']) && !missing(overlay).length, overlay.browser);
  const LINE = '.ph .draft-chip.cm-on.cm-tiny .cm-chip { max-width: 100%; }';
  for (const f of ['src/phone.css', 'src/desk.css', 'src/page.html', 'src/construct/06-export-keys.js', 'src/construct/05-rows-inspector.js', 'src/app/05-panes-rulers.js', 'src/app/09-pane-titles.js', 'src/app/10-tools-menus.js']) {
    const p = select([f], { linesOf: () => ['x', LINE] }), q = select([f], { linesOf: () => ['.top-bar { gap: 8px; }'] });
    ok(`T1: ${f}, a line of the chip's -> the chip suites' shards too`, !missing(p).length, p.browser);
    ok(`T1: ${f}, a line that names no chip class -> not the chip area's own shards`, !q.browser.includes('misc-3'), q.browser);
  }
  ok('T1: src/phone.css without its diff -> the chip suites\' shards too (fail safe)', !missing(select(['src/phone.css'])).length);
  // (the chip's CSS is mostly written on its parts alone: the ×, the ?, the segment choices, the token, the notes)
  for (const l of ['.cm-x { width: 28px; height: 28px; }', '.cm-tokx, .cm-q { width: 20px; }', '.cm-seg.cm-touch .cm-sb::after { height: 40px; }', '.cm-chip > .cm-warn, .cm-chip > .cm-how { flex: 1 0 100%; }']) {
    const p = select(['src/construct/06-export-keys.js'], { linesOf: () => [l] });
    ok(`T1: 06-export-keys.js, the chip part's line "${l}" -> the chip suites' shards too`, !missing(p).length, p.browser);
  }
  const pg = select(['src/page.html'], { linesOf: () => [':root.ph :is(#draftChipL, #draftChipR):not(.cm-on) { left: 8px; }'] });
  ok('T1: page.html, the chip box\'s rule (#draftChipL/R) -> the chip suites\' shards too', !missing(pg).length, pg.browser);
  // (CHIP is a list: every class the overlay sets is in it, so a new or renamed class of the chip fails here, not in a
  // Gate that plans too little; the Inspector's own cm-i… classes are not the chip's)
  const overlaySrc = require('fs').readFileSync(require('path').join(__dirname, '..', 'src/construct/04-chip-overlay.js'), 'utf8');
  const set = [...new Set(overlaySrc.match(/\b(?:cm-[a-z]+|draft-chip|empty-chip)\b/g) || [])], out = set.filter((c) => !(CHIP && CHIP.test(c)));
  ok('every class 04-chip-overlay.js names is a chip class (CHIP)', set.length > 10 && !out.length, { out });
  ok('the Inspector\'s classes (cm-ifield, cm-chipbtn, cm-link) are not the chip\'s', !['cm-ifield', 'cm-chipbtn', 'cm-link', 'cm-ichips', 'cm-tokens'].some((c) => CHIP && CHIP.test(c)));
  ok('T1: a line that names a chip only in a longer word (cm-chips, my-draft-chipper) -> not the chip area', !select(['src/phone.css'], { linesOf: () => ['.cm-chips { }', '.my-draft-chipper { }'] }).browser.includes('misc-3'));
}
for (const f of ['tools/it_table.json', 'tools/ru_extra.json']) ok(`T1: ${f} -> i18n`, same(select([f]).browser, [...AREAS.i18n, 'smoke']), select([f]).browser);
// ci/suite_views.js: the shards of the suites whose entry changed (a pin flip or a note), every suite without a diff
{
  const sv = (suites) => select(['ci/suite_views.js'], suites === undefined ? {} : { suitesOf: () => suites }).browser;
  const shardsOf = (t) => select(['test/' + t]).browser.filter((id) => id !== 'smoke');
  const one = 'kit_settled_cmd.js', two = 'export_cmd.js';
  ok('T1: suite_views.js, one suite\'s entry changed (a pin flip or a note) -> its shards and the smoke shard', same(sv([one]), [...shardsOf(one), 'smoke']), sv([one]));
  ok('T1: suite_views.js, two suites changed -> the shards of both', same(sv([one, two]), [...new Set([...shardsOf(one), ...shardsOf(two)]), 'smoke']), sv([one, two]));
  ok('T1: suite_views.js, no entry changed (a comment) -> the smoke shard alone', same(sv([]), ['smoke']), sv([]));
  ok('T1: suite_views.js without a diff (or unreadable) -> the shards of every listed suite', shardsOf(two).every((id) => sv(undefined).includes(id)) && sv(null).length === sv(undefined).length && sv(undefined).length > 10, sv(undefined));
  const { suitesOfDiff } = require('../ci/impact.js');
  ok('suitesOfDiff, a commit against itself -> no suite', same(suitesOfDiff('HEAD', 'HEAD', 'ci/suite_views.js') || ['?'], []));
  ok('suitesOfDiff, an unknown revision -> null (every suite)', suitesOfDiff('0000000000000000000000000000000000000000', 'HEAD', 'ci/suite_views.js') === null);
}
// (#611) a change that can move layout runs every layout shard: Russian and Italian have the longest words (#609's
// phone.css change ran layout-1 alone)
for (const f of ['src/phone.css', 'src/desk.css', 'src/page.html', 'src/app/19-shell.js', 'src/app/19-steps-view.js']) ok(`T1: ${f} -> layout-1 and layout-2`, ['layout-1', 'layout-2'].every((id) => select([f]).browser.includes(id)), select([f]).browser);
// (#611) ci/layout_baseline.json: the shard of each run whose rows changed; both without a diff
{
  const lb = (runs) => select(['ci/layout_baseline.json'], runs === undefined ? {} : { runsOf: () => runs }).browser;
  ok('T1: layout_baseline.json, only it rows changed -> layout-2 alone', same(lb(['it']), ['layout-2', 'smoke']), lb(['it']));
  ok('T1: layout_baseline.json, only en rows changed -> layout-1 alone', same(lb(['en']), ['layout-1', 'smoke']), lb(['en']));
  ok('T1: layout_baseline.json, en and ru changed -> both', same(lb(['en', 'ru']), ['layout-1', 'layout-2', 'smoke']), lb(['en', 'ru']));
  ok('T1: layout_baseline.json, a changed run the row does not know (a new de run) -> every layout shard (fail safe)', same(lb(['de']), ['layout-1', 'layout-2', 'smoke']) && same(lb(['it', 'de']), ['layout-1', 'layout-2', 'smoke']), [lb(['de']), lb(['it', 'de'])]);
  ok('T1: layout_baseline.json without a diff (or unreadable) -> both', same(lb(undefined), ['layout-1', 'layout-2', 'smoke']) && same(lb(null), ['layout-1', 'layout-2', 'smoke']), [lb(undefined), lb(null)]);
  // (runsOfDiff on real commits, git show at both: 7c06b290 changed every run's matrix and rows (#565); a commit
  // against itself changes none; a revision git does not know cannot be read: null, so every run)
  // (the Gate's unit job checks out the whole history, fetch-depth 0; a local shallow clone without these commits skips
  // them, saying so, rather than failing for a reason that is not the change's)
  const { runsOfDiff } = require('../ci/impact.js');
  const has = (rev) => { try { require('child_process').execFileSync('git', ['cat-file', '-e', `${rev}^{commit}`], { cwd: require('path').join(__dirname, '..'), stdio: 'ignore' }); return true; } catch (e) { return false; } };
  // (in CI, CI=true, the history must be there: a missing commit fails instead of skipping)
  if (!has('7c06b290') || !has('7c06b290~1')) {
    if (process.env.CI) ok('runsOfDiff on real commits: 7c06b290 and its parent are in this CI checkout (fetch-depth 0)', false);
    else console.log('SKIP runsOfDiff on real commits: 7c06b290 or its parent is not in this clone (a shallow checkout); the Gate runs it');
  }
  else {
    const real = runsOfDiff('7c06b290~1', '7c06b290', 'ci/layout_baseline.json');
    ok('runsOfDiff, a real commit that changed every run -> en, ru, it', same(real || [], ['en', 'ru', 'it']), real);
    ok('runsOfDiff, a commit against itself -> no run', same(runsOfDiff('7c06b290', '7c06b290', 'ci/layout_baseline.json') || ['?'], []));
  }
  ok('runsOfDiff, an unknown revision -> null (every run)', runsOfDiff('0000000000000000000000000000000000000000', 'HEAD', 'ci/layout_baseline.json') === null);
}
// (the languages' tables also run the layout gate's Russian and Italian shard, #470)
for (const f of ['src/i18n.js', 'src/i18n_ru.js']) ok(`T1: ${f} -> i18n and layout-2`, same(select([f]).browser, [...AREAS.i18n, ...AREAS['layout-i18n'], 'smoke']), select([f]).browser);
// (notes/ is read by unit tests at most: a notes-only diff, #516's deletions included, runs no browser shard)
for (const f of ['notes/i18n/DESIGN.md', 'notes/i18n/ru/phase2b-fixes.json', 'notes/i18n/inventory_tools/build.js', 'notes/i18n/latex/xe.out', 'notes/sound/review-deformation/a.md']) ok(`T0: ${f} -> the unit tests only`, select([f]).tier === 'T0' && !select([f]).browser.length, select([f]));
ok('T0: a notes-only diff (#516) selects no browser shard', (() => { const p = select(['notes/i18n/inventory_tools/extract.js', 'notes/i18n/latex/pdf.out', 'notes/proto/incremental/x.js', 'notes/v16-user5/review-regress-evidence/cmds/a_cmd.js']); return p.tier === 'T0' && !p.browser.length && !p.glsl.length; })());
ok('T1: inspector, planemenu, params -> the views shards (the five parts, formulas, misc-1, misc-2, new, outline-stray, far-marks, the two partzoom parts, all-skip and prestart-smoke)', same(select(['src/inspector.js', 'src/planemenu.js', 'src/params.js']).browser, ['views-1', 'views-2', 'views-2b', 'views-3', 'views-4', 'formulas', 'misc-1', 'misc-2', 'new', 'outline-stray', 'far-marks', 'partzoom-dpr1', 'partzoom-dpr2', 'all-skip', 'prestart-smoke', 'smoke']));
// (desk.css styles the Inspector, which the phone shows in its edit sheet, and has :root.ph rules of its own)
ok('T1: desk.css -> the desktop, phone and every layout shard', same(select(['src/desk.css'], { linesOf: () => ['.top-bar { gap: 8px; }'] }).browser, [...new Set([...AREAS.desktop, ...AREAS.phone, ...AREAS.layout]), 'smoke']), select(['src/desk.css']).browser);
ok('T1: page.html -> desktop, phone and every layout shard', same(select(['src/page.html'], { linesOf: () => ['.top-bar { gap: 8px; }'] }).browser, [...new Set([...AREAS.desktop, ...AREAS.phone, ...AREAS.layout]), 'smoke']));
// (the export dialog's CSS in page.html: its lines select the export shards too (#498: .xf-body changed and no export
// shard ran); without a diff, so do they)
{
  const DP = [...new Set([...AREAS.desktop, ...AREAS.phone, ...AREAS.layout])];
  for (const l of ['.xf-body { display: grid; }', '.modal.xf { width: 1120px; }', ':root[data-lang="ru"] #xfSize .xf-dim { display: none; }', 'select.xf-select { appearance: auto; }', '.btn.xf-dest { height: 34px; }']) ok(`T1: page.html's export dialog line "${l}" -> desktop, phone and export`, same(select(['src/page.html'], { linesOf: () => ['.top { }', l] }).browser, [...new Set([...DP, ...AREAS.export]), 'smoke']), select(['src/page.html'], { linesOf: () => [l] }).browser);
  ok('T1: page.html without its diff -> the export shards too (fail safe)', AREAS.export.every((id) => select(['src/page.html']).browser.includes(id)));
  ok('T1: page.html, a line that only names xf in a word (.prefix-box) -> no export shard', !select(['src/page.html'], { linesOf: () => ['.boxf-x { }', '.xfoo { }'] }).browser.some((id) => AREAS.export.includes(id)));
}
// (a new suite in no shard's list runs in the catch-all shard, in its own PR: #498's export_fit_cmd.js, #510's tour_words_cmd.js)
{
  const fsx = require('fs'), px = require('path'), f = px.join(__dirname, 'zz_t_impact_new_cmd.js');
  fsx.writeFileSync(f, 'return { pass: true };\n');
  try { ok('T1: a new suite no shard lists -> the catch-all shard (new)', same(select(['test/zz_t_impact_new_cmd.js']).browser, ['new', 'smoke']), select(['test/zz_t_impact_new_cmd.js']).browser); } finally { fsx.rmSync(f, { force: true }); }
}
// (misc-1, misc-2 and misc-3 hold the suites no area shard lists)
for (const [f, id] of [['pin_view_cmd.js', 'misc-1'], ['repeat_cmd.js', 'misc-2'], ['kit_ev_cmd.js', 'misc-3']]) ok(`T1: ${f} -> ${id}`, same(select([`test/${f}`]).browser, [id, 'smoke']), select([`test/${f}`]).browser);
const suite = select(['test/tour_lit_cmd.js']);
ok('T1: a suite -> its shard', suite.tier === 'T1' && same(suite.browser, ['tour', 'smoke']), suite.browser);
ok('T1: a suite in runs -> every shard with one of its runs', same(select(['test/export_deform_cmd.js']).browser, ['export-2', 'export-3', 'export-4', 'smoke']));
for (const f of ['ci/browser.js', '.github/workflows/gate.yml', 'test/cdp_kit/cdpd.js', 'ci/impact.js']) {
  const p = select([f]);
  ok(`T1: ${f} -> the smoke shard (the harness)`, p.tier === 'T1' && same(p.browser, ['smoke']), p);
}

// T2
const cx = select(['src/cx.js']);
ok('T2: src/cx.js -> GLSL (core on Windows and Linux), quality on Linux, perf, the core shards', cx.tier === 'T2' && cx.glsl.length === 9 + LINUX_N && cx.glsl.some((j) => j.tier === 'core') && same(cx.quality, ['ubuntu-latest']) && cx.perf && same(cx.browser, [...AREAS.core, 'smoke']), cx);
const sph = select(['src/sphere.js']);
ok('T2: src/sphere.js is no GLSL page\'s input: no GLSL', sph.tier === 'T2' && !sph.glsl.length && sph.perf, sph.glsl);
const inv = select(['src/inverse.js']);
ok('T2: src/inverse.js -> only the inverse page\'s GLSL jobs', same(inv.glsl.map((j) => j.os + j.page), ['windows-latestinverse', 'macos-latestinverse', 'ubuntu-latestinverse']), inv.glsl);
// (issue #20: the inverse's ops and patterns, out of inverse.js, are inputs of the same page only)
for (const f of ['src/invops.js', 'src/invrept.js', 'src/invpatterns.js']) { const p = select([f]); ok(`T2: ${f} -> only the inverse page's GLSL jobs`, p.tier === 'T2' && same(p.glsl.map((j) => j.os + j.page), ['windows-latestinverse', 'macos-latestinverse', 'ubuntu-latestinverse']), p.glsl); }
// (issue #20: region.js's line refinement, out of it, selects what region.js selects)
ok('T2: src/regionlines.js -> the same as src/region.js', (() => { const a = select(['src/regionlines.js']), b = select(['src/region.js']); return a.tier === b.tier && same(a.glsl, b.glsl) && same(a.browser, b.browser); })());
// (issue #20: funcs.js's sheets and formula steps, out of it, select what funcs.js selects)
for (const f of ['src/sheets.js', 'src/formulasteps.js']) ok(`T2: ${f} -> the same as src/funcs.js`, (() => { const a = select([f]), b = select(['src/funcs.js']); return a.tier === b.tier && same(a.glsl, b.glsl) && same(a.browser, b.browser); })());
// (issue #20: parse.js's symbolic calculus, out of it, selects what parse.js selects)
ok('T2: src/symbolic.js -> the same as src/parse.js', (() => { const a = select(['src/symbolic.js']), b = select(['src/parse.js']); return a.tier === b.tier && same(a.glsl, b.glsl) && same(a.browser, b.browser); })());
ok('T2: a GLSL test file -> its page only, no browser shards', (() => { const p = select(['test/glsl_test_adv.js']); return p.tier === 'T2' && p.glsl.every((j) => j.page === 'adv') && p.glsl.length === 3 && !p.browser.length && !p.quality.length; })());
ok('--glsl-deep: every chain on Windows too (adv in its two jobs), Linux still core', (() => { const p = select(['test/glsl_test_adv.js'], { glslDeep: 'the label glsl-deep' }); return p.glsl.length === 4 && p.glsl.every((j) => j.tier === (j.os === 'ubuntu-latest' ? 'core' : 'all')) && p.glslDeep; })());
ok('T2: ci/quality.js -> quality only', (() => { const p = select(['ci/quality.js']); return p.tier === 'T2' && same(p.quality, ['ubuntu-latest']) && !p.perf && !p.glsl.length; })());
ok('a paired job chosen by its runner is forced (A/A); one chosen by the app is not', (() => { const a = select(['test/regress/perf/run.js']), b = select(['ci/quality.js', 'README.md']), c = select(['src/cx.js']), d = select(['src/cx.js', 'test/regress/perf/scenes.js']); return a.forcePerf && !a.forceQuality && b.forceQuality && !b.forcePerf && !c.forcePerf && !c.forceQuality && d.forcePerf && !d.forceQuality; })());
ok('T2: ci/perf_busy.js (the perf shard\'s load guard) -> perf only', (() => { const p = select(['ci/perf_busy.js']); return p.tier === 'T2' && p.perf && !p.quality.length; })());
ok('T2: ci/perf_shards.js -> perf only', (() => { const p = select(['ci/perf_shards.js']); return p.tier === 'T2' && p.perf && !p.quality.length; })());

// T3
for (const f of ['src/app/wrap.js', 'src/gl/wrap.js', 'src/app/01-core.js', 'build.py', 'tools/src_parts.py', 'tools/bundle.mjs']) {
  const p = select([f]);
  ok(`T3: ${f}`, p.tier === 'T3' && p.full && same(p.browser, ALL) && p.glsl.length === 9 + LINUX_N && p.quality.length === 3 && p.perf, p.tier);
}
ok('T3 with --glsl-deep (a push to main, the nightly): every GLSL chain', select(['build.py'], { full: 'push', glslDeep: 'push' }).glsl.length === 14 + LINUX_N);
const unk = select(['LICENSE', 'README.md']);
ok('T3: a path no row knows (fail safe)', unk.tier === 'T3' && unk.unknown && same(unk.browser, ALL) && unk.quality.length === 3, unk.why);
ok('T3: a new src/ file no row knows', select(['src/new.js']).tier === 'T3' && select(['src/app/19-new-part.js']).tier === 'T3');
// the split files' parts (src/app/, src/gl/): every one has a row of its own
{
  const fs = require('fs'), path = require('path');
  const parts = ['app', 'gl'].flatMap((d) => { try { return fs.readdirSync(path.join(__dirname, '..', 'src', d)).map((f) => `src/${d}/${f}`); } catch (e) { return []; } });
  ok('every part of src/app/ and src/gl/ has a row', parts.length > 20 && parts.every((f) => rowOf(f) && !/\*\*/.test(rowOf(f).glob)), parts.filter((f) => !rowOf(f)));
  ok('a part: src/app/17-tour.js -> the tour shards', same(select(['src/app/17-tour.js']).browser, [...AREAS.tour, 'smoke']));
  ok('a part: src/app/16-sound.js -> sound', same(select(['src/app/16-sound.js']).browser, ['sound', 'smoke']));
  const g = select(['src/gl/02-glsl-inverse.js']);
  ok('a part: src/gl/02-glsl-inverse.js -> T2, the inverse GLSL page (src/gl is its input)', g.tier === 'T2' && g.glsl.length && g.glsl.every((j) => j.page === 'inverse') && g.perf, g.glsl);
  ok('a part: src/app/03-exact-images.js -> T2', select(['src/app/03-exact-images.js']).tier === 'T2');
  // (the GL's uniforms: a line of a src/gl/ part that declares, numbers or sets one runs the suites that read the programs'
  // sources, GLR._src: gl_uniform_units checks every program's samplers against the texture units' table, in misc-3, which
  // neither T2 nor the views area names)
  const shardsOf = (f) => SHARDS.filter((s) => suitesOf(s.id).some((e) => e.split('#')[0] === f)).map((s) => s.id);
  const want = [...new Set(['gl_uniform_units_cmd.js', 'glchain_slot_cap_cmd.js'].flatMap(shardsOf))], missing = (p) => want.filter((id) => !p.browser.includes(id));
  ok('the glsrc area holds the shards of the suites that read the programs\' sources (misc-3 among them)', want.includes('misc-3') && want.every((id) => (AREAS.glsrc || []).includes(id)), { want, glsrc: AREAS.glsrc });
  const LINES = {
    'src/gl/04-programs-resources.js': '  const SAMPLER_UNITS = { uLut: 0, uW: 1, uCW: 4 };',
    'src/gl/03-glsl-3d.js': 'uniform int uN; uniform highp sampler2D uCW;',
    'src/gl/01-state-glsl-2d.js': 'uniform highp sampler2D uW; uniform int uCW; uniform int uCStride;',
    'src/gl/06-draws-3d.js': "    u1i(P, 'uGap', gap); u4f(P, 'uBox', 0, 0, 1, 1);",
    'src/gl/07-inverse-api.js': "    _src: { logK, DEFS, SAMPLER_UNITS, program: (name) => program(name) },",
  };
  for (const [f, l] of Object.entries(LINES)) {
    const p = select([f], { linesOf: () => ['x', l] });
    ok(`T2: ${f}, a line that declares, numbers or sets a uniform -> the glsrc shards too`, !missing(p).length, p.browser);
  }
  for (const f of Object.keys(LINES)) {
    const q = select([f], { linesOf: () => ['  const w = Math.max(1, n - 1); // the uniforms of a grid'] });
    ok(`T2: ${f}, a line that names no uniform -> not the glsrc area's own shards`, !q.browser.includes('misc-3'), q.browser);
  }
  // (the GL's own setters, called directly: gl.uniform1i(, gl.uniform4fv(, gl.uniformMatrix4fv()
  for (const l of ['      gl.uniform1i(P.loc.uPal, 14);', '    gl.uniform4fv(loc.uK, K);', '  gl.uniformMatrix4fv(P.loc.uMVP, false, M);', '  gl.uniform1ui(loc.uN, n);']) {
    const p = select(['src/gl/04-programs-resources.js'], { linesOf: () => [l] });
    ok(`T2: 04-programs-resources.js, the GL's setter "${l.trim()}" -> the glsrc shards too`, !missing(p).length, p.browser);
  }
  ok('T2: a src/gl/ part without its diff -> the glsrc shards too (fail safe)', !missing(select(['src/gl/04-programs-resources.js'])).length);
  ok('GL_UNIFORM: not a word that only contains uniform (uniforms, uniformly) or a call that only ends like a setter (menu1i()', !['the uniforms', 'uniformly spaced', 'menu1i(P, 1)'].some((l) => GL_UNIFORM && GL_UNIFORM.test(l)));
  ok('tools/join_src.js (tsc only) -> T0', select(['tools/join_src.js']).tier === 'T0');
  ok('tools/inspect.js and its page script (the visual inspection, by hand: #470) -> T0', ['tools/inspect.js', 'test/lib/inspect_page.js'].every((f) => select([f]).tier === 'T0'));
  ok('tools/example_link_time.js (the link time of an example\'s programs, by hand) -> T0', select(['tools/example_link_time.js']).tier === 'T0');
  ok('the layout library and its matrix (#470) -> the layout shards', ['test/lib/layout.js', 'test/lib/layout_matrix.js'].every((f) => { const p = select([f]); return p.tier === 'T1' && p.browser.includes('layout-1') && p.browser.includes('layout-2'); }));
  // (the start-up file in its parts: the params and links, init() and the start stay T3; the constructions'
  // model and adapter are theirs and core; the test hooks select the suites that call a changed hook)
  for (const f of ['src/app/18-params.js', 'src/app/20-init.js', 'src/app/22-start.js']) ok(`a part: ${f} -> T3`, select([f]).tier === 'T3');
  const cm = select(['src/app/19-constructions.js']);
  ok('a part: src/app/19-constructions.js -> T2, the constructions and the core shards', cm.tier === 'T2' && same(cm.browser, [...new Set([...AREAS.constructions, ...AREAS.core]), 'smoke']), cm.browser);
  // ((#366 prototype) the steps view's part: the views', the desktop's and the phone's shards)
  const sv = select(['src/app/19-steps-view.js']);
  ok('a part: src/app/19-steps-view.js -> T1, the views, desktop, phone and every layout shard', sv.tier === 'T1' && same(sv.browser, [...new Set([...AREAS.views, ...AREAS.desktop, ...AREAS.phone, ...AREAS.layout]), 'smoke']), sv);
  // (step 3: the area wiring in init() is in the areas' parts; the shell's and the phone adapter's parts are separate)
  ok('a part: src/app/19-shell.js -> the desktop, phone and every layout shard', same(select(['src/app/19-shell.js']).browser, [...new Set([...AREAS.desktop, ...AREAS.phone, ...AREAS.layout]), 'smoke']));
  ok('a part: src/app/19-phone.js -> the phone shards', same(select(['src/app/19-phone.js']).browser, [...AREAS.phone, 'smoke']));
  const H = 'src/app/21-test-hooks.js';
  ok('the test hooks without their diff (--files): T3', select([H]).tier === 'T3' && select([H], { hooksOf: () => null }).tier === 'T3');
  ok('the test hooks, a diff that names no hook: T3', select([H], { hooksOf: () => [] }).tier === 'T3');
  const zp = select([H], { hooksOf: () => ['__cmwZp'] });
  ok('the test hooks: __cmwZp changed -> the shards of the suites that call it (zp_cmd.js among them), not everything', zp.tier === 'T1' && zp.browser.includes('smoke') && zp.browser.length < ALL.length && zp.reasons.some((r) => /zp_cmd\.js/.test(r.effect)), zp.browser);
  ok('the test hooks: a changed hook no suite calls -> T3 (fail safe), not nothing', (() => { const p = select([H], { hooksOf: () => ['__cmwNoSuiteCallsThis'] }); return p.tier === 'T3' && /no browser suite calls/.test(p.why.join(' ')); })());
  // (a local run's leftover test/*_cdp/ (git-ignored: ci/browser.js's and tools/inspect.js's kit copies and their
  // command files) is not a caller: CI's checkout never has it)
  {
    const d = path.join(__dirname, 'zz_t_impact_cdp', 'q');
    fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, '1.js'), '__cmwZp(); __cmwNoSuiteCallsThis();\n');
    try {
      const { hookCallers } = require('../ci/impact.js');
      ok('the test hooks: a leftover test/*_cdp/ calls no hook', !hookCallers(['__cmwZp', '__cmwNoSuiteCallsThis']).outside.some((f) => /_cdp\//.test(f)));
      ok('the test hooks: __cmwZp stays T1 with a leftover test/*_cdp/', select([H], { hooksOf: () => ['__cmwZp'] }).tier === 'T1');
    } finally { fs.rmSync(path.join(__dirname, 'zz_t_impact_cdp'), { recursive: true, force: true }); }
  }
  const ps = select([H], { hooksOf: () => ['__cmwPaneStatus'] });
  ok('the test hooks: a hook the quality runner calls -> T3', ps.tier === 'T3' && ps.why.some((w) => /run_quality\.js/.test(w)), ps.why);
  ok('the by-hand pages (gl-test, css-fixture: no CI job opens them) -> T0, not T3', ['test/gl_make_test.py', 'test/gl_test.js', 'test/make_css_fixture.py', 'test/css_fixture.js'].every((f) => select([f]).tier === 'T0'));
  ok('the Arb oracle (dev-only) -> T0', select(['tools/arb_reference.py', 'tools/arb_compare.js', 'notes/arb/reference.json']).tier === 'T0');
}
// (the name is built here, so that this file does not name it)
ok('T3: a test file nothing names', select([`test/${['nobody', 'names', 'this'].join('_')}.json`]).tier === 'T3');
const lab = select(['README.md'], { full: 'the label full-gate' });
ok('T3: the label full-gate (or a push, the nightly run, a run by hand) forces everything', lab.tier === 'T3' && same(lab.browser, ALL) && lab.why.includes('the label full-gate') && !lab.skipped.length, lab);
ok('T3: one unknown path among known ones still forces everything', select(['src/tour.js', 'Makefile']).tier === 'T3');

// the merged PRs the analysis named, on the new rows: #370's desk.css diff runs the phone shards; #375's,
// #349's and #342's hunks are wired in the chain head's, the shell's and the
// view controls' parts: their areas, not everything
{
  const d370 = select(['src/desk.css', 'test/dh_cmd.js']);
  ok('#370 (desk.css, dh_cmd.js): the phone shards too', AREAS.phone.every((id) => d370.browser.includes(id)) && d370.tier !== 'T3', d370.browser);
  for (const [pr, files] of [['#375', ['src/app/09-pane-titles.js', 'src/app/11-pipeline.js', 'src/desk.css', 'test/pane_heads_1024_cmd.js']], ['#349', ['src/app/19-shell.js', 'test/phone_landscape_cmd.js']], ['#342', ['src/app/09-pane-titles.js', 'src/app/05-panes-rulers.js', 'src/desk.css']]]) {
    const pl = select(files);
    ok(`${pr}: its wiring in its area's part -> T1, the desktop and phone shards`, pl.tier === 'T1' && [...AREAS.desktop, ...AREAS.phone].every((id) => pl.browser.includes(id)) && pl.browser.length < ALL.length, pl.browser);
  }
}

// the same build
const sb = select(['src/app/wrap.js', 'src/app/17-tour.js', 'src/tour.js', 'src/cx.js', 'tools/src_parts.py'], { sameBuild: true });
ok('same build: app paths select nothing (T0)', sb.tier === 'T0' && nothing(sb) && sb.reasons.every((r) => /same as the reference/.test(r.effect)), sb);
const sb2 = select(['src/app/wrap.js', 'test/tour_cmd.js'], { sameBuild: true });
ok('same build: a test path still selects its suite', sb2.tier === 'T1' && same(sb2.browser, ['tour', 'smoke']), sb2);
ok('same build: a non-app unknown path still forces T3', select(['src/app/wrap.js', 'LICENSE'], { sameBuild: true }).tier === 'T3');
ok('a different build: the map decides', select(['src/app/wrap.js'], { sameBuild: false }).tier === 'T3');

// the most of several paths, and what is skipped
const mix = select(['src/tour.js', 'src/sound.js', 'README.md']);
ok('several paths: the union of their shards', mix.tier === 'T1' && same(mix.browser, [...AREAS.tour, 'sound', 'smoke']));
ok('skipped lists what does not run', mix.skipped.includes('perf') && mix.skipped.includes('GLSL inverse') && mix.skipped.includes('browser phone-swap-1') && !mix.skipped.includes('browser tour'), mix.skipped);
ok('rowOf: the first matching row wins', rowOf('src/app/wrap.js').effect.full && rowOf('test/regress/README.md').glob === '**/*.md');

// a train's floor (--suites): the suites a change's shards hold. Each of the five changes behind #3557's unrun reds (a
// suite red at a wave's gate that no train had run since the change) selects its suite from its files
{
  const reach = (files, want) => suitesOfPlan(select(files)).some((r) => r.replace(/#.*/, '') === want);
  ok('floor: #3419 (35e642010: the steps view, a 2-D GLSL part, Inverse) reaches steps_cut_specks', reach(['src/app/19-steps-view.js', 'src/gl/01-state-glsl-2d.js', 'src/inverse.js'], 'steps_cut_specks_cmd.js'));
  ok('floor: #3491 (4e06f9eab: the glide\'s pole tracks) reaches steps_mesh_tie', reach(['src/app/19-steps-poles.js'], 'steps_mesh_tie_cmd.js'));
  ok('floor: #3342 (1d69de2ad: the copy cull) reaches warm_bar', reach(['src/app/19-steps-view.js', 'src/app/19-steps-warm.js', 'src/gl/06-carry-cull.js', 'src/gl/06-land-warm.js'], 'warm_bar_cmd.js'));
  ok('floor: #3088 (8890bf191: the Play gate) reaches chain_discard', reach(['src/app/19-steps-gate.js', 'src/app/19-steps-view.js', 'src/glsl.js'], 'chain_discard_cmd.js'));
  ok('floor: #3090 (f00dfaf13: the glide table\'s fade and its suite) reaches steps_labels', reach(['src/app/03-glide-rev.js', 'test/steps_glide_rev_cmd.js'], 'steps_labels_cmd.js'));
  ok('floor: the suites are each run once, sorted', (() => { const f = suitesOfPlan(select(['src/app/19-steps-poles.js'])); return f.length > 0 && JSON.stringify(f) === JSON.stringify([...new Set(f)].sort()); })());
  // (a shard that no area names is reached by no app change, only by an edit of its own suites: every shard with suites is in an
  // area, but smoke, which every app change adds, and the NEWT A/B runs, paired against a base by ci/newt_ab.js)
  const named = new Set(Object.values(AREAS).flat());
  const orphans = ALL.filter((id) => !named.has(id) && !['smoke', 'newt-ab', 'newt-ab-2'].includes(id));
  ok('floor: every shard with suites is in an area (smoke and the NEWT A/B runs aside)', orphans.length === 0, orphans);
}
// the maths rows (#3577): the core shards and a few named suites, never a views shard; the inverse pass's and the series
// reversion's files add their suites, and so do the app's glides by series reversion
{
  const FOUR = ['steps_glide_pow_flat_cmd.js', 'steps_glide_preimage_cmd.js', 'steps_glide_root_exp_cmd.js', 'steps_sphere_glide_cmd.js'];
  const VIEWS = AREAS.views.filter((id) => id !== 'formulas');
  const P = (f) => Object.assign({ suites: [] }, select([f]));
  const has = (p, s) => p.suites.includes(s) || suitesOfPlan(p).includes(s);
  // (the cost the maths rows were decided on, derived rather than counted, so that a suite joining a core shard moves both
  // sides: the shards are the T2 core set and smoke, and the four sentinels add four runs, none already in a core shard)
  const T2_CORE = [...AREAS.core, 'smoke'].sort();
  const coreShards = (p) => JSON.stringify([...p.browser].sort()) === JSON.stringify(T2_CORE);
  const fourOnTop = (p) => suitesOfPlan(p).length === suitesOfPlan(Object.assign({}, p, { suites: [] })).length + suitesOfPlan({ browser: [], suites: FOUR }).length;
  const cxPlan = P('src/cx.js');
  ok('maths: cx.js runs the core shards and smoke, no views shard', coreShards(cxPlan) && !cxPlan.browser.some((id) => VIEWS.includes(id)), cxPlan.browser);
  ok('maths: cx.js names the four sentinels, none in a core shard: its runs are its shards\' and four more', JSON.stringify(cxPlan.suites) === JSON.stringify(FOUR) && fourOnTop(cxPlan), [cxPlan.suites, suitesOfPlan(cxPlan).length]);
  // (each check fails on what it guards: a views shard among the shards; a named suite a core shard already runs)
  const inCore = AREAS.core.flatMap((id) => suitesOf(id)).find((r) => !r.includes('#') && !FOUR.includes(r));
  ok('control: a views shard among cx.js\'s shards fails the shards check', !coreShards(Object.assign({}, cxPlan, { browser: cxPlan.browser.concat('views-1') })));
  ok('control: a named suite a core shard runs fails the runs check', !!inCore && !fourOnTop(Object.assign({}, cxPlan, { suites: FOUR.slice(1).concat(inCore) })), inCore);
  ok('maths: glsl.js the same four, nothing more', JSON.stringify(P('src/glsl.js').suites) === JSON.stringify(FOUR));
  ok('maths: inverse.js adds steps_glide_inverse', has(P('src/inverse.js'), 'steps_glide_inverse_cmd.js') && FOUR.every((s) => has(P('src/inverse.js'), s)));
  ok('maths: invops.js too', has(P('src/invops.js'), 'steps_glide_inverse_cmd.js'));
  ok('maths: reversion.js adds steps_glide_rev', has(P('src/reversion.js'), 'steps_glide_rev_cmd.js') && !has(P('src/reversion.js'), 'steps_glide_inverse_cmd.js'));
  ok('maths: glslrev.js and revworker.js too', has(P('src/glslrev.js'), 'steps_glide_rev_cmd.js') && has(P('src/revworker.js'), 'steps_glide_rev_cmd.js'));
  ok('app: 03-glide-rev.js reaches steps_glide_rev', has(P('src/app/03-glide-rev.js'), 'steps_glide_rev_cmd.js'));
  ok('app: 02-sm-deep.js reaches steps_rest_front', has(P('src/app/02-sm-deep.js'), 'steps_rest_front_cmd.js'));
  ok('app: 03-exact-images.js stays core only', P('src/app/03-exact-images.js').suites.length === 0);
  ok('gl: 01-state-glsl-2d.js names steps_cut_specks (#3419 broke it)', P('src/gl/01-state-glsl-2d.js').suites.includes('steps_cut_specks_cmd.js'), P('src/gl/01-state-glsl-2d.js').suites);
  ok('gl: 04-tex-pass.js does not', !has(P('src/gl/04-tex-pass.js'), 'steps_cut_specks_cmd.js'));
  // (a named suite a selected shard already runs is not named again)
  const both = Object.assign({ suites: [] }, select(['src/reversion.js', 'test/steps_glide_rev_cmd.js']));
  ok('a named suite that a selected shard runs is left to the shard', both.browser.includes('views-2') && !both.suites.includes('steps_glide_rev_cmd.js'), both.suites);
  ok('a core row with named suites stays T2, its suites beside its shards', P('src/app/03-glide-rev.js').tier === 'T2' && P('src/cx.js').tier === 'T2');
  // (gate.yml runs every plan with --full: each named suite is then in a selected shard, so its suites output is [])
  ok('a full plan names no suites: every shard runs, the named suites with them', select(['src/cx.js'], { full: 'a run by hand' }).suites.length === 0 && select(['src/inverse.js'], { full: 'x' }).suites.length === 0);
  ok('every named suite exists and runs in the browser jobs', MAP.flatMap(([, e]) => e.named || []).every((s) => require('fs').existsSync(require('path').join(__dirname, s)) && !require('../ci/browser_suites').EXCLUDED[s]));
}
// the tools: each has a row of its own, and only the published page's strippers, the build's helpers and the bundler force
// the whole gate; a tool a unit test names runs the unit tests, one the glide ratchet runs adds the smoke shard
{
  const fs = require('fs'), path = require('path');
  const tools = fs.readdirSync(path.join(__dirname, '..', 'tools'), { withFileTypes: true }).filter((e) => e.isFile()).map((e) => `tools/${e.name}`);
  const FULL = ['tools/bundle.mjs', 'tools/hook_marker.js', 'tools/src_parts.py', 'tools/strip_css.js', 'tools/strip_js.js', 'tools/ts_strip.js'];
  const forced = tools.filter((f) => select([f]).full);
  ok('tools: only the build\'s tools force the whole gate (a tool no test names would: T3)', JSON.stringify(forced.sort()) === JSON.stringify(FULL), forced);
  ok('tools: each forcing one says why', FULL.every((f) => { const r = rowOf(f); return !!r && r.effect.full && !!r.effect.why; }));
  ok('tools: glide_scoreboard, named by its unit test, is T0', select(['tools/glide_scoreboard.js']).tier === 'T0' && !select(['tools/glide_scoreboard.js']).full);
  ok('tools: the glide ratchet\'s glide_kit adds the smoke shard', select(['tools/glide_kit.js']).browser.includes('smoke') && !select(['tools/glide_kit.js']).full);
  ok('tools: a by-hand tool (vertex_reuse) is T0 with no browser shard', select(['tools/vertex_reuse.js']).tier === 'T0' && select(['tools/vertex_reuse.js']).browser.length === 0);
  // (its name built here, so that no test file, this one included, names it)
  const unnamed = `tools/${['zz', 'unnamed', 'tool'].join('_')}.js`;
  ok('tools: a new tool no test names is T3', select([unnamed]).full && /no test names it/.test(select([unnamed]).why.join()));
}

console.log(`${n - fails}/${n} passed`);
process.exit(fails ? 1 : 0);
