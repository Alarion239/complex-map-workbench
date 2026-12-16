'use strict';
// Which jobs of the Gate a change can affect (ci/README.md, CI tiers). From the files changed since the reference
// (the plan job's: a pull request's base, the previous main) it picks the tier and the jobs:
//   T0       always: the plan and the unit tests (lint runs in its own workflow)
//   T1 UI    the browser shards of the areas the change touches, and the smoke shard
//   T2 core  the renderer or the maths: GLSL (the pages whose inputs changed), quality (Linux only), the perf suite's
//            checks, the core browser shards and the smoke shard
//   T3       everything: a push to main, the nightly run, a run by hand, the label full-gate, or a path this file
//            does not know (fail safe)
// The same build: when the change touches the app (src/, build.py, tools/src_parts.py) and the reference's dist/ files are byte for byte
// the same as this checkout's (a comment, a move, a refactor), the rows of those paths select nothing.
//   node ci/impact.js [--base REF | --ref SHA] [--head REF] [--files a,b,...] [--full REASON] [--no-build]
//                     [--print | --json | --github | --run | --suites]
// --base: diff from the merge base with REF (default origin/main; what a pull request would show); --ref: from SHA
// itself (the plan job: its checkout is the merge with the base). --files: these paths instead of a diff (a
// hypothetical change; no same-build check). --print: what would run; --json: the plan as JSON; --github: the plan
// job's outputs ($GITHUB_OUTPUT) and its summary; --suites: the browser suites of the plan's shards, one a line (a
// train's floor: every suite its diff reaches, a floor beneath the suites picked for it); --run: the unit tests and the
// selected browser shards here (set CMW_ANGLE and CMW_CHROME_ARGS as the browser jobs do: ci/README.md, Locally).
// ci/gate.js runs every job of a plan here, GLSL, quality and perf included.
const fs = require('fs');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const { ROOT, PY, run, summary, reEscape } = require('./lib');
const { SHARDS, suitesOf, onlyOf } = require('./browser_shards');
const { COVERED, CAP, entryOf, load: loadReach } = require('./suite_reach');
const { EXCLUDED } = require('./browser_suites');
const GLSL = require('./glsl');

// the browser shards of each area (ids of ci/browser_shards.js)
const AREAS = {
  phone: ['tour-phone', 'tour-audit-phone', 'phone-swap-1', 'phone-swap-2', 'phone-swap-3', 'ux165-2', 'i18n-phone'],
  tour: ['tour', 'tour-phone', 'tour-audit-phone', 'tour-audit-desktop'],
  export: ['export-1', 'export-2', 'export-3', 'export-4', 'images'],
  sound: ['sound'],
  deform: ['deform', 'images', 'phone-swap-1'],
  constructions: ['perp', 'constructions', 'ux165-1'],
  i18n: ['i18n', 'i18n-desktop', 'i18n-phone', 'raw-tex'],   // (raw-tex: #465, a string's TeX never on screen)
  // (views: the steps view's suites, the page's one view; misc-1 and misc-2 hold more of them, and new every suite no shard
  // lists yet, so a change to the view reaches them as it reaches views-1 to -4)
  views: ['views-1', 'views-2', 'views-2b', 'views-2c', 'views-2d', 'views-3', 'views-4', 'formulas', 'misc-1', 'misc-2', 'new', 'outline-stray', 'cut-scene', 'far-marks', 'all-skip', 'prestart-smoke'],
  desktop: ['views-1', 'views-2', 'views-2b', 'views-2c', 'views-2d', 'views-3', 'views-4', 'formulas', 'misc-1', 'misc-2', 'new', 'outline-stray', 'cut-scene', 'far-marks', 'all-skip', 'prestart-smoke', 'ux165-1', 'ux165-2', 'tour-audit-desktop', 'i18n-desktop'],
  core: ['images', 'exact-1', 'exact-2', 'deform', 'formulas'],
  // the layout gate (#470): a change that can move layout runs every language (#611: Russian and Italian have the longest
  // words, where text spills first); the languages' tables alone run Russian and Italian
  layout: ['layout-1', 'layout-2'],
  'layout-i18n': ['layout-2'],
  'layout-en': ['layout-1'],
  // chip: the shards of the suites that read the draft chip (their source names one of its classes, CHIP), set below
  // from the suites themselves, so a suite that comes to read the chip, or moves shard, is followed
  chip: [],
  // glsrc: the shards of the suites that read the GL's program sources (GLR._src: the programs' declarations, the
  // texture units, the uniform counts), set below from the suites themselves
  glsrc: [],
};

// What a path selects. The first row whose pattern matches wins (* is any name, ** any path, {a,b} either); a path no
// row matches is T3. A part of the app or the GL (src/app/NN-*.js, src/gl/NN-*.js) also runs, by name, the suites that
// ci/suite_reach.json says reach it (a map of coverage; a broad file, one only the page's load runs, or one with no entry,
// only its row's). Effects: full (T3), areas (their browser shards), core (T2: quality, perf and the core shards),
// glsl/quality/perf (that job; glsl: 'all' for every page, otherwise the pages whose inputs the path is),
// suite (the shards of test/<suite>_cmd.js), named (these browser suites by name, x_cmd.js, run beside the shards with
// ci/browser.js --only: a file's own suites in a shard too large to take whole), uses (a test helper: whatever uses
// it), hooks (the test hooks: the shards
// of the suites that call a hook the diff changes; T3 when the diff's hooks cannot be named, no suite calls them, or a
// hook is called outside the browser suites and unit tests), lines (the areas of the changed lines that match a pattern:
// [[RegExp, ...areas]]; without a diff, every one of them), runs (a JSON file of runs, ci/layout_baseline.json: the
// areas of the runs whose entry changed, { run: [...areas] }; every one without a diff or when it cannot be read), suites (ci/suite_views.js: the shards of the suites whose entry differs between the two commits, every suite without a diff or when it cannot be read; the smoke shard too), harness (the smoke shard proves the runner), t0 (the unit tests cover it). Every GLSL page whose inputs (ci/glsl.js) include the path runs as well.
const full = (why) => ({ full: true, why });
const ui = (...areas) => ({ areas });
const T0 = { t0: true };
// (a line of the export dialog's CSS in src/page.html; its markup is src/figure/07-dialog.js, under the export row)
const EXPORT_DIALOG = /\.xf-|\.modal\.xf\b|#xf[A-Z]/;
// (the draft chip's names: its box, .draft-chip or .empty-chip and #draftChipL/R, the chip, the forms its layout takes
// and its parts: the text, the segment choices, the token, the ?, the × and the notes; every class 04-chip-overlay.js
// sets is one: test/t_impact.js)
const CHIP = /\b(?:draft-chip|empty-chip|draftChip[LR]?|cm-(?:chip|on|tiny|under|low|tch|touch|t|nw|x|q|seg|sb|icons|tan|tok|tokx|how|warn))\b/;
// (a line of the GL's that declares, numbers or sets a uniform: a GLSL declaration, the texture units' table, a setter)
const GL_UNIFORM = /\buniform(?:[1-4](?:i|f|ui)v?|Matrix[2-4](?:x[2-4])?fv)?\b|\bSAMPLER_UNITS\b|\bu(?:[1-4][if]v?|3|M4)\(/;
const chipLines = (effect) => Object.assign(effect, { lines: [...(effect.lines || []), [CHIP, 'chip']] });
const HARNESS = { harness: true };
// (the maths rows' named suites: the exp after √z, a power's float32 underflow and overflow, the glide on the Sphere, and
// far preimages through √'s cut; the exact-1 and exact-2 shards, which the core rows select, hold the negative powers, the trigonometric
// zoom paths, NEWT's warm-up and the exact look)
const MATHS_SENTINELS = ['steps_glide_root_exp_cmd.js', 'steps_glide_pow_flat_cmd.js', 'steps_sphere_glide_cmd.js', 'steps_glide_preimage_cmd.js'];
const MAP = [
  // the app
  // the app (src/app/: app.js in parts, joined in name order by build.py; a part not listed here is T3)
  ['src/{app,gl}/wrap.js', full('the closure around the parts')],
  ['src/app/01-core.js', full('the app\'s state and its core, under every area')],
  // ([#385] the start-up file in parts along its seams, joined in name order as before, byte for byte the same build)
  ['src/app/18-params.js', full('the shared numbers and links, under every area')],
  ['src/app/19-constructions.js', { core: true, areas: ['constructions'] }],                // the constructions' model and adapter
  ['src/app/19-phone.js', ui('phone')],                                                     // the phone layout's adapter (#385)
  ['src/app/19-shell.js', ui('desktop', 'phone', 'layout')],                                       // the header, its menus, the panels and drawers (#385)
  ['src/app/19-steps-fit.js', ui('views', 'desktop', 'phone', 'layout')],                           // the thread's and the head's fit, a part of the steps view
  ['src/app/19-glide-ties.js', ui('views', 'desktop', 'phone')],                                   // a glide's sheet copies where sheets k and −k overlap, a part of the steps view
  ['src/app/19-glide-fade.js', ui('views', 'desktop', 'phone')],                                   // a glide frame's pattern faded while it moves too fast (#2824), a part of the steps view
  ['src/app/19-steps-gate.js', ui('views', 'desktop', 'phone', 'layout')],                          // the Play gate, a part of the steps view
  ['src/app/19-steps-poles.js', ui('views', 'desktop', 'phone', 'layout')],                         // the glide's pole tracks, a part of the steps view
  ['src/app/19-steps-pre.js', ui('views', 'desktop', 'phone', 'layout')],                           // the preimage grids of the frames between planes, past clipWin, a part of the steps view
  ['src/app/19-steps-prelp.js', ui('views', 'desktop', 'phone', 'layout')],                         // the preimage grids beside a singular point of the frame's map, log-polar about it
  ['src/app/19-steps-ring.js', ui('views', 'desktop', 'phone', 'layout')],                          // the outer ring's size about the whole plane's mesh, a part of the steps view
  ['src/app/19-steps-glidelines.js', ui('views', 'desktop', 'phone', 'layout')],                    // a glide's frames' outlines, refined for the glide's maps, a part of the steps view
  ['src/app/19-steps-view.js', ui('views', 'desktop', 'phone', 'layout')],                         // the steps view (#366 prototype)
  ['src/app/19-steps-warm.js', ui('views', 'desktop', 'phone', 'layout')],                         // the warm-up at rest, a part of the steps view
  ['src/app/19-steps-polar.js', ui('views', 'desktop', 'phone', 'layout')],                        // the whole plane's share under the steps view's polar ring
  ['src/app/19-steps-strip.js', ui('views')],                                                   // the steps view's strips along a cut's lips (#1108)
  ['src/app/19-steps-motion.js', ui('views')],                                                  // the steps view's look in a pan or zoom: a moving frame's layers (#3868)
  ['src/app/19-steps-classic.js', ui('views')],                                                 // the classic core's glide frames, a test hook's (the glide scoreboard's classic column, #3441)
  ['src/app/19-thread-edit.js', ui('views', 'desktop', 'phone', 'layout')],                        // chain editing on the thread, a part of the steps view
  ['src/app/19-steps-arrive.js', { core: true, areas: ['views'] }],                             // the steps view's glide frames near arrival: the departure plane's no-value colour fades out
  ['src/app/19-steps-warp.js', { core: true, areas: ['views'] }],                               // the steps view's glide departure: a pace that does not depend on the zoom
  ['src/app/19-steps-ahead.js', { core: true, areas: ['views'] }],                              // the steps view's render-ahead frames (#1339; its suite is in the exact-1 or exact-2 shard)
  ['src/app/19-steps-half.js', { core: true, areas: ['views'] }],                               // the steps view's glide frames' kept layers: the plots, and the half-resolution colour layer
  ['src/app/19-steps-choice.js', { core: true, areas: ['views'] }],                             // the steps view's choices made while a loaded chain waits to be adopted (#2892, #2919)
  ['src/app/19-steps-cut-hold.js', { core: true, areas: ['views'] }],                           // the steps view's page held while a cut's handle is dragged, the readout written once a frame (#1159)
  ['src/app/19-steps-coarse.js', { core: true, areas: ['views'] }],                             // the pulled-back regions' bands by a coarse mask and a pass over the pixels it reaches
  ['src/app/19-floor-pick.js', ui('views', 'desktop', 'phone')],                                   // the steps view's floor picker, the Preimages tool (pick) (#1982)
  ['src/app/19-readout.js', ui('views', 'desktop', 'phone')],                                      // a stage disc's readout card in the Inspector (#1983)
  ['src/app/19-glide-tile.js', ui('views', 'desktop', 'phone', 'layout')],                         // the glide's formula tile over the left plane (#1533)
  ['src/app/19-lookdown.js', ui('views', 'desktop', 'phone')],                                     // Look down: the target ring, lines, critical marks and key (#1984)
  ['src/app/19-stack.js', ui('views', 'desktop', 'phone')],                                        // the Stack: the floor and the glass seen by the Tilt camera (#1986)
  ['src/app/19-stack-tubes.js', ui('views', 'desktop', 'phone')],                                  // the Stack's tubes, critical strands and narrowing labels (#1987)
  ['src/app/19-stack-pick.js', ui('views', 'desktop', 'phone')],                                   // picking in the Stack: the floor's and the glass's points under the pointer (#1988)
  ['src/app/19-land-carry.js', ui('views', 'desktop', 'phone')],                                   // the Landscape's carried surface in the steps view: the outer far ring's walls (#2476), the carry's period
  ['src/app/19-land-pick.js', ui('views', 'desktop', 'phone')],                                    // the pick on the Landscape's sheets: their points under the pointer and the lit twins (#1995)
  ['src/app/19-stack-links.js', ui('views', 'desktop', 'phone')],                                  // the Stack's connectors, straight and curved, and their switch (#1996)
  ['src/app/19-stack-chain.js', ui('views', 'desktop', 'phone')],                                  // the Stack's chains: a glass level for each plane between the floor and the glass (#1990)
  ['src/app/20-init.js', full('the app\'s start-up')],                                     // (its area wiring is in the areas' parts: #385)
  ['src/app/21-test-hooks.js', { hooks: true }],                                           // window.__cmw*: what calls them
  ['src/app/22-start.js', full('the app\'s start')],
  ['src/app/{03-glide-rev,03-glide-revwait}.js', { core: true, named: ['steps_glide_rev_cmd.js'] }],   // glides by series reversion and their tables' wait, and their suite
  ['src/app/02-sm-deep.js', { core: true, named: ['steps_rest_front_cmd.js'] }],   // the parked whole plane's deeper mesh, and its suite
  ['src/app/02-refine-gate.js', { core: true, named: ['steps_refine_gate_cmd.js'] }],   // the refinement gate, and its suite
  ['src/app/{02-gpu-regions,03-exact-images,03-span-paths,05-colour-standin,07-preimages-integrals}.js', { core: true }],   // regions, exact images, All-at-once spans' inverse paths, the colour plot's stand-in, preimages
  ['src/app/04-labels-zeros-poles.js', ui('views', 'constructions')],                     // labels, zeros and poles
  ['src/app/05-panes-rulers.js', chipLines(ui('views', 'desktop', 'phone'))],             // view fitting, panes, rulers (and the chip's lines)
  ['src/app/06-deformation.js', ui('deform')],                                             // the deformation
  ['src/app/08-thumbnails-render.js', { core: true, areas: ['views'] }],                   // the render loop
  ['src/app/09-pane-titles.js', chipLines(ui('desktop', 'phone'))],                       // pane titles, option strips (and the chip's lines)
  ['src/app/10-tools-menus.js', chipLines(ui('constructions', 'desktop', 'phone'))],      // the tools and menus (and the chip's lines)
  ['src/app/11-pipeline.js', ui('views', 'desktop', 'phone')],                             // the function chain's edits, Repeat and range
  ['src/app/12-command-palette.js', ui('desktop', 'i18n')],                                // the command palette
  ['src/app/13-export-captions.js', ui('export', 'i18n')],                                 // guarantees, export, captions
  ['src/app/14-interaction.js', ui('constructions', 'desktop', 'phone')],                  // pointer and keys
  ['src/app/15-examples-guide.js', ui('desktop', 'phone', 'tour')],                        // examples, the guide
  ['src/app/16-sound.js', ui('sound')],
  ['src/app/17-tour.js', ui('tour')],
  // the WebGL renderer (src/gl/: gl.js in parts): T2, and the views shards where it draws the 3D scenes
  // (and a line that declares, numbers or sets a uniform, the suites that read the programs' sources: glsrc)
  // (the 2-D shaders' state, and the suite that holds a glide frame's cut free of specks against the inverse pass, named
  // here because ci/suite_reach.json gives this file as broad)
  ['src/gl/01-state-glsl-2d.js', { core: true, lines: [[GL_UNIFORM, 'glsrc']], named: ['steps_cut_specks_cmd.js'] }],
  ['src/gl/{01-colorplot,01-sheet-key,01-state-glsl-carry,01-state-glsl-far-test,02-glsl-inverse,02-glsl-inverse-fade,02-glsl-inverse-staged,02-glsl-inverse-union,03-carry-centre,03-carry-strip,04-line-pieces,04-phase-lut,04-programs-resources,04-tex-pass,05-frames-2d-draws,06-carry-strip,06-inverse-coarse,06-inverse-half,06-inverse-lazy,06-inverse-lean,06-inverse-need,06-warm-first,06-warm-variants,07-inverse-api}.js', { core: true, lines: [[GL_UNIFORM, 'glsrc']] }],
  ['src/gl/{03-carry-cull,03-carry-far,03-glsl-3d,03-glsl-3d-rim,03-glsl-carry,03-carry-refine,06-draws-3d,06-carry-copies,06-carry-cull,06-carry-far,06-carry-passes,06-carry-refine,06-carry-sheets,06-carry-walls,06-land-carry-hooks,06-land-gap-hooks,06-land-near,06-land-refine,06-land-stand-ins,06-land-warm,06-carry-globe-mask}.js', { core: true, areas: ['views'], lines: [[GL_UNIFORM, 'glsrc']] }],   // the Landscape, the sphere; the carried surface's refinement, far ring and copies (and their cull), the carried sheets' far ring (and its test hooks)
  ['src/view.js', full('the planes\' view transform, under every area')],
  ['build.py', full('the build itself')],
  ['tools/src_parts.py', full('how build.py joins the split files')],
  ['tools/ts_strip.js', full('how the test pages and the lint read the TypeScript files of src/')],
  ['tools/bundle.mjs', full('the bundle of the app\'s modules (esbuild)')],
  ['vendor/**', full('the vendored typesetter and faces, in every page')],
  ['tools/vendor.py', T0],                                                     // writes vendor/ (by hand); t_vendor checks it
  ['src/phone.*', chipLines(ui('phone', 'layout'))],                          // the phone layout, its script and CSS (and the chip's lines)
  ['src/tour.js', ui('tour')],                                                // the guided tour (a stand-in for node: src/tour/'s parts)
  ['src/tour/**', ui('tour')],                                                // tour.js in parts (#1552), the same
  ['src/figure/**', ui('export')],                                           // exported figures, and the images shard
  ['src/{sound,seasong}.js', ui('sound')],                                    // the sound, the sea song
  ['src/sound/**', ui('sound')],                                              // sound.js in parts
  ['src/{construct,constr,constrpoc,constrortho}.js', ui('constructions')],   // perp, constructions, the ux165 rail
  ['src/construct/04-chip-overlay.js', ui('constructions', 'chip')],                    // the draft chip: its suites' shards too
  ['src/construct/{05-rows-inspector,06-export-keys}.js', chipLines(ui('constructions'))],   // (and the chip's lines: its CSS)
  ['src/construct/**', ui('constructions')],                                  // construct.js in parts (#20), the same
  ['src/i18n*.js', ui('i18n', 'layout-i18n')],                               // the languages and their tables
  ['src/{inspector,planemenu,params}.js', ui('views')],                       // views and formulas
  ['src/commands.js', ui('desktop', 'i18n')],                                 // the command palette (desktop: formulas too)
  ['src/soundhooks.js', ui('sound')],                                         // the sound hooks: the cues, listening, loops
  ['src/export.js', ui('export', 'i18n')],                                    // export, captions and the figure's renderer
  ['src/glyphmatch.js', ui('views', 'desktop', 'phone', 'layout')],         // the glide tile's glyph matching (#2409)
  ['src/morphpaths.js', ui('deform')],                                        // the deformation's paths
  ['src/integrals.js', { core: true, areas: ['desktop'] }],                   // the integrals (from part 07; the palette's ∫ too)
  ['src/examples.js', ui('desktop', 'phone', 'tour')],                        // the examples and the guide (from part 15)
  // the page's markup and its CSS: both layouts; the export dialog's rules (.xf-…, .modal.xf, #xf…) its shards too, and
  // the chip's lines the chip's
  ['src/page.html', chipLines(Object.assign(ui('desktop', 'phone', 'layout'), { lines: [[EXPORT_DIALOG, 'export']] }))],
  ['src/desk.css', chipLines(ui('desktop', 'phone', 'layout'))],             // the desktop styles, and the Inspector's in the phone's sheet (#385); the chip's lines
  // the maths and the renderer: T2, and the shards that draw or compute exactly
  // (the maths' sentinels: glides that draw through the complex arithmetic, the roots and the cuts, a few minutes in all;
  // the inverse pass's files add its suite, the series reversion's its, #3577)
  ['src/{inverse,invops,invrept,invpatterns,glslroots}.js', { core: true, named: [...MATHS_SENTINELS, 'steps_glide_inverse_cmd.js'] }],
  ['src/{reversion,revworker,glslrev}.js', { core: true, named: [...MATHS_SENTINELS, 'steps_glide_rev_cmd.js'] }],
  ['src/{cx,symbolic,parse,funcs,natpaths,sheets,formulasteps,derivs,newtray,zoompane,critical,pieces,recognize,calc,regionlines,region,curves,sphere,spherestages,spherelines,glsl,glslchainj,glsllogs,glslspecial}.js', { core: true, named: MATHS_SENTINELS }],
  ['src/{palette,homrange}.ts', { core: true }],
  // the generators of the tables in src/ and their inputs
  ['tools/{it_table,ru_extra}.json', ui('i18n')],
  ['tools/make_{ru,it}_table.py', ui('i18n')],
  ['tools/js_blank_comments.js', ui('i18n')],                                 // (the Russian table generator's comment blanker)
  ['tools/melodies/**', ui('sound')],
  ['tools/join_src.js', T0],
  // the tools: the published page's strippers (build.py runs them on every build); the glide measurement the glide
  // ratchet runs (ci/glide_ratchet.js: the harness's smoke, as the ratchet's own row) and the tests that name it; the
  // by-hand tools no job runs; and any other tool, by the suites and unit tests that name it (none: T3)
  ['tools/{strip_js,strip_css,hook_marker}.js', full('how build.py strips the published page and drops its test hooks')],
  ['tools/{glide_perf,glide_kit,glide_frames}.js', { uses: true, harness: true }],
  ['tools/{first_draw,glide_attrib,glide_held,half_crops,rat_bars,rev_tables,vertex_reuse,melody_curve,to_esm}.js', T0],   // by hand: measurements, the melody generator, the codemod
  ['{tools/inspect.js,test/lib/inspect_page.js}', T0],                          // the visual inspection (#470): by hand, no CI job runs it
  ['tools/example_link_time.js', T0],                                         // the link time of an example's programs (the inverse size A/B): by hand, no CI job runs it
  ['tools/{first_visit_prof,fv_marks}.js', T0],                    // the first visit's profile (#3065, #3668), and its marks: by hand, no CI job runs them
  // the by-hand probes (tools/probes/*: what the warm jobs ask of the GPU, the click's delays; #3692, #3065) and their libs: unit tests only, no CI job
  // runs them, so a change to one needs no browser floor (a probe that becomes a gate runs under its gate's own row)
  ['tools/{probes/*,lib/gl_trace_inject,lib/gl_trace_stats,lib/press_timing}.js', T0],
  ['tools/arb_{reference.py,compare.js}', T0],                                // the Arb oracle (notes/arb/): dev-only                                                  // joins the parts for tsc only (lint)
  ['notes/i18n/**', T0],                                                       // the i18n design and tables: unit tests only (t_i18n, t_terms, t_cyr, t_ux165_*)
  // the docs (a README beside the tests or the CI scripts too)
  ['**/*.md', T0],
  // the tests
  ['test/t_*.js', T0],
  ['test/*_cmd.js', { suite: true }],
  ['test/regress/test_compare.py', T0],
  ['test/{gl_make_test.py,gl_test.js,make_css_fixture.py,css_fixture.js}', T0],   // by-hand pages (dist/gl-test.html, css-fixture.html): no CI job opens them
  ['test/regress/perf/cdp.js', { glsl: 'all', quality: true, perf: true }],   // the Chrome driver of the paired gates
  ['test/regress/quality/**', { quality: true }],
  ['test/regress/compare_quality.py', { quality: true }],
  ['test/regress/{perf/**,compare_perf.py}', { perf: true }],
  ['test/regress/compare.py', { quality: true, perf: true }],
  ['test/cdp_kit/**', HARNESS],                                               // the daemon every browser suite runs in
  ['test/**', { uses: true }],                                                // a helper or fixture: what uses it
  ['tools/**', { uses: true }],                                               // a tool: the suites and unit tests that name it
  // CI itself
  // (#611) the layout ratchet's baseline: the shard of each run whose rows changed (en: layout-1; ru, it: layout-2)
  ['ci/layout_baseline.json', { runs: { en: ['layout-en'], ru: ['layout-i18n'], it: ['layout-i18n'] } }],
  ['ci/suite_views.js', { suites: true }],                                    // (the view each suite tests: the suites whose entry changed)
  ['ci/impact.js', HARNESS],                                                  // (test/t_impact.js covers it)
  ['ci/reference.js', { glsl: 'all', quality: true, perf: true }],            // the paired gates' reference build
  ['ci/quality.js', { quality: true }],
  ['ci/perf_{shard,shards,busy,verdicts}.js', { perf: true }],
  ['ci/**', HARNESS],                                                         // (ci/glsl.js: an input of every page)
  ['.github/**', HARNESS],
  // the development tools and the docs
  ['{package.json,package-lock.json,eslint.config.js,tsconfig.json,ruff.toml,.gitignore}', T0],
  ['types/**', T0],
  ['plan/**', T0],
  ['notes/**', T0],
];

function globRe(g) {
  let s = '', depth = 0;
  for (let i = 0; i < g.length; i++) {
    const c = g[i];
    if (g.startsWith('**/', i)) { s += '(?:.*/)?'; i += 2; } else if (g.startsWith('**', i)) { s += '.*'; i++; } else if (c === '*') s += '[^/]*';
    else if (c === '{') { s += '(?:'; depth++; } else if (c === '}') { s += ')'; depth--; } else if (c === ',' && depth) s += '|';
    else s += c.replace(/[.+?^$()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${s}$`);
}
const ROWS = MAP.map(([glob, effect]) => ({ glob, re: globRe(glob), effect }));
const rowOf = (f) => ROWS.find((r) => r.re.test(f)) || null;

// the GLSL jobs of the Gate (each platform's shader compiler; ci/README.md, GLSL tiers). Windows renders in software
// (Direct3D 11 compiles every program on the CPU), so a pull request runs its core tier there (test/glsl_tiers.js), the
// glsl page in quarters; the whole set, every chain (glsl in eighths, adv in two jobs), runs on a push to main, the
// nightly run, a run by hand and the label glsl-deep. macOS has a virtual GPU (minutes a page) and few machines: its
// pages run whole, every chain, always
const MAC_JOBS = ['glsl', 'adv', 'inverse'].map((page) => ({ os: 'macos-latest', page, part: '1/1', tier: 'all' }));
// (Linux: Chrome's own SwiftShader, CPU WebGL2, what headless Chrome falls back to without a GPU and what the figure
// exports render on: its built-in sin and cos keep only Vulkan's minimum accuracy, and its last bits differ from the
// GPUs'. Its core tier on every run: the glsl page in halves (its chains compile on one core), adv and inverse whole.
// A chain a renderer does not survive is not run there (GLSLTiers.NOT_ON: SwiftShader's SWIFTSHADER_HANG, which lists
// none, and lavapipe's LAVAPIPE_CRASH))
const LINUX_JOBS = [
  ...[1, 2].map((i) => ({ os: 'ubuntu-latest', page: 'glsl', part: `${i}/2`, tier: 'core' })),
  { os: 'ubuntu-latest', page: 'adv', part: '1/1', tier: 'core' },
  { os: 'ubuntu-latest', page: 'inverse', part: '1/1', tier: 'core' },
  { os: 'ubuntu-latest', page: 'dh', part: '1/1', tier: 'core' },
];
const GLSL_JOBS = [
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((i) => ({ os: 'windows-latest', page: 'glsl', part: `${i}/8`, tier: 'all' })),
  { os: 'windows-latest', page: 'adv', part: '1/1', sections: 'direct,keys,compile', tier: 'all' },
  { os: 'windows-latest', page: 'adv', part: '1/1', sections: 'main', tier: 'all' },
  { os: 'windows-latest', page: 'inverse', part: '1/1', tier: 'all' },
  ...MAC_JOBS,
  ...LINUX_JOBS,
];
const GLSL_CORE_JOBS = [
  ...[1, 2, 3, 4].map((i) => ({ os: 'windows-latest', page: 'glsl', part: `${i}/4`, tier: 'core' })),
  { os: 'windows-latest', page: 'adv', part: '1/1', tier: 'core' },
  { os: 'windows-latest', page: 'inverse', part: '1/1', tier: 'core' },
  ...MAC_JOBS,
  ...LINUX_JOBS,
];
const QUALITY_OS = ['ubuntu-latest', 'windows-latest', 'macos-latest'];
// (the build's inputs: what the same-build check covers)
const isApp = (f) => f.startsWith('src/') || f === 'build.py' || f === 'tools/src_parts.py' || f === 'tools/bundle.mjs';
const fileOf = (e) => e.split('#')[0];

function testFiles() { return fs.readdirSync(path.join(ROOT, 'test')).filter((f) => /\.js$/.test(f)); }
// the browser shards that run test/<file> (its runs may be in several; one listed nowhere runs in the catch-all)
function shardsOfSuite(file) {
  return SHARDS.filter((s) => { try { return suitesOf(s.id).some((e) => fileOf(e) === file); } catch (e) { return false; } }).map((s) => s.id);
}
// the shards of the browser suites whose source matches re
function shardsReading(re) {
  return [...new Set(testFiles().filter((t) => /_cmd\.js$/.test(t) && !EXCLUDED[t] && re.test(fs.readFileSync(path.join(ROOT, 'test', t), 'utf8'))).flatMap(shardsOfSuite))];
}
AREAS.chip = shardsReading(CHIP);
AREAS.glsrc = shardsReading(/\bGLR\._src\b/);
// the GLSL pages whose inputs include f (test/fixtures: the directory)
function glslPagesOf(f) {
  return GLSL.PAGES.filter((p) => GLSL.inputsOf(p).some((i) => i === f || f.startsWith(i + '/'))).map((p) => p.id);
}

// [#385] the files that name window.__cmw<name> (a whole word): the browser suites (test/*_cmd.js) and unit tests are
// fine; anything else that calls a hook (the app itself, the quality and perf runners, ci/, the cdp kit) is outside
function hookCallers(names) {
  const re = new RegExp(`\\b(?:${names.map(reEscape).join('|')})\\b`);
  const suites = [], outside = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
      const rel = `${dir}/${e.name}`;
      // (test/*_cdp/: a git-ignored copy of the cdp kit and its command files, which ci/browser.js and tools/inspect.js leave
      // behind on a local run; no diff names it, and CI's checkout never has it)
      if (e.isDirectory()) { if (!/^(node_modules|dist|\.ci|\.git|fixtures)$/.test(e.name) && !/^test\/[^/]+_cdp$/.test(rel)) walk(rel); continue; }
      if (!/\.(js|mjs|py|html)$/.test(e.name) || rel === 'src/app/21-test-hooks.js') continue;
      if (!re.test(fs.readFileSync(path.join(ROOT, rel), 'utf8'))) continue;
      if (/^test\/[^/]+_cmd\.js$/.test(rel)) { if (!EXCLUDED[e.name]) suites.push(e.name); } else if (!/^test\/t_[^/]+\.js$/.test(rel)) outside.push(rel);
    }
  };
  for (const d of ['src', 'test', 'ci', 'tools']) walk(d);
  return { suites, outside };
}
// the text of file f at commit rev, or null when git cannot show it (a new or deleted file, an unknown commit: an answer
// for the callers, so its stderr is quiet)
function showAt(rev, f) {
  try { return execFileSync('git', ['show', `${rev}:${f}`], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch (e) { return null; }
}
// [#385] the hooks a diff of src/app/21-test-hooks.js changes: each changed line (old and new) belongs to the hook
// defined at or above it (a line "  window.__cmw<name> =" starts one, the comments before it belong to it); null when a
// changed line is above every hook or in a statement that is not one (a helper between hooks)
function hooksOfDiff(from, head, f) {
  let diff;
  try { diff = git('diff', '-U0', '--no-renames', from, head, '--', f); } catch (e) { return null; }
  const text = (rev) => { const t = showAt(rev, f); return t == null ? [] : t.split('\n'); };
  const lines = { old: text(from), new: text(head) };
  // (the hook of line n, 1-based: the next definition at or after the comment block n is in, else the one above it)
  const hookAt = (L, n) => {
    const def = (i) => { const m = /^ {2}(?:\/\*\* @type \{any\} \*\/ \(window\)|window)\.(__cmw\w+)\s*=/.exec(L[i] || ''); return m ? m[1] : null; };
    let i = n - 1;
    if (/^\s*\/\//.test(L[i] || '')) { for (let j = i; j < L.length; j++) { const d = def(j); if (d) return d; if (!/^\s*\/\//.test(L[j] || '')) break; } }
    // (a top-level line that is not a hook, a comment or a closing bracket, e.g. a helper between hooks: not known)
    for (; i >= 0; i--) { const d = def(i); if (d) return d; if (/^ {2}[^ /})\]]/.test(L[i] || '')) return null; }
    return null;
  };
  const names = new Set();
  for (const h of diff.split('\n').filter((l) => l.startsWith('@@'))) {
    const m = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(h);
    if (!m) return null;
    for (const [side, start, count] of [['old', +m[1], m[2] == null ? 1 : +m[2]], ['new', +m[3], m[4] == null ? 1 : +m[4]]]) {
      for (let n = start; n < start + count; n++) { const k = hookAt(lines[side], n); if (!k) return null; names.add(k); }
    }
  }
  return [...names];
}

// the changed lines of f between two commits, removed and added, without their +/- (null when git cannot say)
function linesOfDiff(from, head, f) {
  try { return git('diff', '-U0', '--no-renames', from, head, '--', f).split('\n').filter((l) => /^[-+](?![-+]{2} )/.test(l)).map((l) => l.slice(1)); } catch (e) { return null; }
}
// the keys whose entry differs between two commits (an added or removed key included) in the object load(rev) reads
// from f; null when either side cannot be read
function changedEntries(from, head, f, load) {
  const a = load(from), b = load(head);
  if (!a || !b) return null;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
}
// [#611] the runs of a JSON file { runs: { <run>: ... } } whose entry differs between two commits; null when either side
// cannot be read or parsed
function runsOfDiff(from, head, f) {
  return changedEntries(from, head, f, (rev) => { try { return JSON.parse(showAt(rev, f)).runs || {}; } catch (e) { return null; } });
}
// the suites whose entry of VIEWS in ci/suite_views.js differs between two commits (a note too: it can hide a tag
// change); null when either side cannot be loaded
function suitesOfDiff(from, head, f) {
  return changedEntries(from, head, f, (rev) => {
    try { const m = { exports: {} }; new Function('module', 'exports', 'require', showAt(rev, f))(m, m.exports, (id) => require(id)); return m.exports.VIEWS; } catch (e) { return null; }
  });
}
// files: the changed paths; opts: { full: reason, glslDeep: reason (every GLSL chain on Windows too), sameBuild: true |
// false | null (not checked), hooksOf: (path) -> the test hooks its diff changes, or null (the CLI's, from the diff),
// linesOf: (path) -> its changed lines, or null (the CLI's, from the diff), runsOf: (path) -> the runs whose entry
// changed, or null (the CLI's, from the diff), suitesOf: (path) -> the suites whose entry changed, or null (the CLI's, from the diff) }
// -> the plan
function select(files, opts = {}) {
  const reasons = [];   // { path, rule, effect: text }
  const browser = new Set(), glsl = new Set(), named = new Set();
  let core = false, quality = false, perf = false, unknown = false, wantSmoke = false;
  // a paired job chosen by a path outside the app (its runner, its scenes) runs even when the app is the same as the
  // reference's (--force: an A/A run), or it would only report "nothing to compare" and never run the change
  let forceQuality = false, forcePerf = false;
  const fullWhy = [];
  if (opts.full) fullWhy.push(opts.full);
  const say = (p, rule, effect) => reasons.push({ path: p, rule, effect });
  // (the suite map: opts.reach, a map object or null for none; ci/suite_reach.json when not given)
  const reach = opts.reach !== undefined ? opts.reach : loadReach();
  for (const f of files) {
    const row = rowOf(f);
    if (isApp(f) && opts.sameBuild === true) { say(f, row ? row.glob : '(none)', 'nothing: the build is the same as the reference\'s'); continue; }
    for (const id of glslPagesOf(f)) glsl.add(id);
    if (!row) { unknown = true; fullWhy.push(`${f}: no row in ci/impact.js`); say(f, '(none)', 'T3: a path ci/impact.js does not know'); continue; }
    const e = row.effect;
    if (e.full) { fullWhy.push(`${f}: ${e.why}`); say(f, row.glob, `T3: ${e.why}`); continue; }
    const got = [];
    if (e.t0) got.push('the unit tests');
    if (e.areas) { for (const a of e.areas) for (const id of AREAS[a]) browser.add(id); got.push(`${e.areas.join(', ')} shards`); wantSmoke = true; }
    if (e.core) { core = quality = perf = true; for (const id of AREAS.core) browser.add(id); wantSmoke = true; got.push('T2: quality, perf, the core shards'); }
    if (e.glsl === 'all') { for (const p of GLSL.PAGES) glsl.add(p.id); got.push('every GLSL page'); }
    if (e.quality && !e.core) { quality = true; forceQuality = forceQuality || !isApp(f); got.push(isApp(f) ? 'quality' : 'quality (A/A when the app is unchanged)'); }
    if (e.perf && !e.core) { perf = true; forcePerf = forcePerf || !isApp(f); got.push(isApp(f) ? 'perf' : 'perf (A/A when the app is unchanged)'); }
    if (e.lines) {
      // (the changed lines, old and new: a pattern's areas when one of them matches it; all of them without a diff)
      const lines = opts.linesOf ? opts.linesOf(f) : null;
      for (const [re, ...areas] of e.lines) {
        if (lines && !lines.some((l) => re.test(l))) continue;
        for (const a of areas) for (const id of AREAS[a]) browser.add(id);
        wantSmoke = true; got.push(`${areas.join(', ')} shards (${lines ? 'its changed lines' : 'no diff'}: ${re})`);
      }
    }
    if (e.runs) {
      // (the runs whose entry differs between the two commits; every run without a diff, when the file cannot be read, or
      // when a changed run has no entry in the row: a new run, a renamed key)
      const changed = opts.runsOf ? opts.runsOf(f) : null, known = !changed || changed.every((k) => k in e.runs);
      const keys = Object.keys(e.runs).filter((k) => !changed || !known || changed.includes(k));
      for (const k of keys) for (const a of e.runs[k]) for (const id of AREAS[a]) browser.add(id);
      wantSmoke = true; got.push(`the shards of runs ${keys.join(', ') || 'none'} (${!changed ? 'no diff' : known ? 'its changed runs' : `a changed run the row does not know: ${changed.filter((k) => !(k in e.runs)).join(', ')}`})`);
    }
    if (e.suites) {
      const diff = opts.suitesOf ? opts.suitesOf(f) : null;
      const ids = new Set();
      for (const t of diff || Object.keys(require('./suite_views').VIEWS)) if (!EXCLUDED[t]) for (const id of shardsOfSuite(t)) ids.add(id);
      for (const id of ids) browser.add(id);
      wantSmoke = true; got.push(`the shards of the suites ${diff ? 'whose entry changed' : 'listed (no diff, or unreadable)'}: ${[...ids].join(', ') || 'none'}`);
    }
    if (COVERED.test(f) && reach !== null) {
      // (a part of the app or the GL: the suites ci/suite_reach.json says reach it, by name; a broad file or one with no
      // entry has its row's areas only)
      const v = entryOf(reach, f);
      if (Array.isArray(v)) { for (const s of v) named.add(s); wantSmoke = true; got.push(`ci/suite_reach.json: ${v.length} suites`); }
      else got.push(v === 'broad' ? `ci/suite_reach.json: broad (more than ${reach.cap || CAP} suites): its row's areas` : v === 'load' ? 'ci/suite_reach.json: load (only what every page runs as it loads): its row\'s areas' : 'no entry in ci/suite_reach.json: its row\'s areas');
    }
    if (e.named) { for (const s of e.named) named.add(s); wantSmoke = true; got.push(`the suites ${e.named.map((s) => s.replace(/_cmd\.js$/, '')).join(', ')}`); }
    if (e.harness) { wantSmoke = true; got.push('the smoke shard'); }
    if (e.suite) {
      const base = path.basename(f);
      if (EXCLUDED[base]) got.push(`nothing here (${base} does not run in the browser jobs)`);
      else { const ids = shardsOfSuite(base); for (const id of ids) browser.add(id); wantSmoke = true; got.push(`its shards: ${ids.join(', ') || 'none'}`); }
    }
    if (e.uses) {
      // a test helper or fixture: the suites and unit tests whose source names it (or the GLSL pages built from it)
      const base = path.basename(f), dir = path.join(ROOT, 'test');
      const users = testFiles().filter((t) => t !== base && /^(t_.*|.*_cmd)\.js$/.test(t) && fs.readFileSync(path.join(dir, t), 'utf8').includes(base));
      const suites = users.filter((t) => /_cmd\.js$/.test(t) && !EXCLUDED[t]);
      for (const t of suites) for (const id of shardsOfSuite(t)) browser.add(id);
      if (suites.length) wantSmoke = true;
      if (!users.length && !glslPagesOf(f).length) { unknown = true; fullWhy.push(`${f}: no test names it`); say(f, row.glob, 'T3: a file no suite or unit test names'); continue; }
      got.push(`what uses it: ${users.join(', ') || 'GLSL'}`);
    }
    if (e.hooks) {
      // ([#385] a test hook acts only when something calls it: the suites that name a changed hook)
      const names = opts.hooksOf ? opts.hooksOf(f) : null;
      const calls = names && names.length ? hookCallers(names) : null;
      // (fail safe: a changed hook no browser suite calls is not "nothing to run" but T3, as a hunk the map cannot place)
      if (!calls || calls.outside.length || !calls.suites.length) {
        const why = !names ? 'its changed hooks are not known (no diff, or a line outside every hook)' : !names.length ? 'no hook in its diff' : calls.outside.length ? `a hook called outside the browser suites (${calls.outside.join(', ')})` : `no browser suite calls ${names.join(', ')}`;
        fullWhy.push(`${f}: ${why}`); say(f, row.glob, `T3: ${why}`); continue;
      }
      for (const t of calls.suites) for (const id of shardsOfSuite(t)) browser.add(id);
      wantSmoke = true;
      got.push(`the suites that call ${names.join(', ')}: ${calls.suites.join(', ') || 'none'}`);
    }
    const pages = glslPagesOf(f);
    if (pages.length && e.glsl !== 'all') got.push(`GLSL ${pages.join(', ')}`);
    say(f, row.glob, got.join('; ') || 'the unit tests');
  }
  const isFull = fullWhy.length > 0;
  const allShards = SHARDS.filter((s) => suitesOf(s.id).length).map((s) => s.id);
  if (isFull) { allShards.forEach((id) => browser.add(id)); GLSL.PAGES.forEach((p) => glsl.add(p.id)); quality = perf = true; }
  if (wantSmoke) browser.add('smoke');
  const shards = allShards.filter((id) => browser.has(id));
  // (the named suites that no selected shard runs; each by itself, every run of it)
  const inShards = new Set(shards.flatMap((id) => suitesOf(id)).map((r) => r.replace(/#.*/, '')));
  const suites = [...named].filter((s) => !EXCLUDED[s] && !inShards.has(s)).sort();
  const glslJobs = (opts.glslDeep ? GLSL_JOBS : GLSL_CORE_JOBS).filter((j) => glsl.has(j.page));
  const tier = isFull ? 'T3' : core || quality || perf || glslJobs.length ? 'T2' : shards.length || suites.length ? 'T1' : 'T0';
  const plan = {
    tier, full: isFull, why: fullWhy, unknown, sameBuild: opts.sameBuild ?? null, reasons, glslDeep: opts.glslDeep || null,
    browser: shards, suites, glsl: glslJobs, quality: quality ? (isFull ? QUALITY_OS : ['ubuntu-latest']) : [], perf,
    forceQuality: quality && forceQuality, forcePerf: perf && forcePerf,
  };
  plan.skipped = [
    ...allShards.filter((id) => !browser.has(id)).map((id) => `browser ${id}`),
    ...GLSL.PAGES.filter((p) => !glsl.has(p.id)).map((p) => `GLSL ${p.id}`),
    ...QUALITY_OS.filter((o) => !plan.quality.includes(o)).map((o) => `quality on ${o}`),
    ...(perf ? [] : ['perf']),
  ];
  return plan;
}

const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim();
function changedFiles(from, head) { return git('diff', '--name-only', '--no-renames', from, head).split('\n').filter(Boolean); }
// the app's dist files built at ref and in this checkout are byte for byte the same (the offline page too, #21)
function sameBuild(ref) {
  const { buildReference } = require('./reference');
  const R = buildReference(ref);
  if (run(PY, ['build.py']) !== 0) throw new Error('this checkout did not build');
  return ['complex-map-workbench.html', 'complex-map-workbench-offline.html', 'test.html'].every((f) => {
    const a = path.join(ROOT, 'dist', f), b = path.join(R.dist, f);
    return fs.existsSync(a) && fs.existsSync(b) && fs.readFileSync(a).equals(fs.readFileSync(b));
  });
}

function format(plan, md) {
  const L = [];
  const code = (s) => (md ? `\`${s}\`` : s);
  L.push(md ? `### Tier ${plan.tier}${plan.full ? ' (the whole gate)' : ''}` : `tier ${plan.tier}${plan.full ? ' (the whole gate)' : ''}`);
  if (plan.why.length) L.push(`${md ? '\n' : ''}why the whole gate: ${plan.why.join('; ')}`);
  L.push(plan.glslDeep ? `GLSL: every chain on Windows too (${plan.glslDeep})` : 'GLSL: the core tier on Windows, every chain on macOS');
  if (plan.sameBuild !== null) L.push(`the build ${plan.sameBuild ? 'is byte for byte the same as' : 'differs from'} the reference's`);
  if (md) L.push('', '| path | row of ci/impact.js | selects |', '|---|---|---|', ...plan.reasons.slice(0, 200).map((r) => `| \`${r.path}\` | \`${r.rule}\` | ${r.effect} |`));
  else for (const r of plan.reasons) L.push(`  ${r.path}  [${r.rule}]  -> ${r.effect}`);
  if (md && plan.reasons.length > 200) L.push(`| … | | ${plan.reasons.length - 200} more |`);
  L.push(md ? '' : '', md ? '**runs**' : 'runs:');
  const glslJobs = plan.glsl.map((j) => `${j.page} ${j.tier === 'core' ? 'core ' : ''}${j.part}${j.sections ? ` ${j.sections}` : ''} (${j.os.split('-')[0]})`);
  const runs = [
    ['unit tests', 'yes'],
    ['browser shards', plan.browser.length ? plan.browser.map(code).join(', ') : 'none'],
    ['browser suites', (plan.suites || []).length ? plan.suites.map(code).join(', ') : 'none'],
    ['GLSL', glslJobs.length ? glslJobs.join(', ') : 'none'],
    ['quality', plan.quality.length ? plan.quality.join(', ') + (plan.forceQuality ? ' (--force)' : '') : 'none'],
    ['perf', plan.perf ? `yes (Windows; skipped when the GPU machines gate speed)${plan.forcePerf ? ' (--force)' : ''}` : 'none'],
  ];
  if (md) L.push('', '| job | |', '|---|---|', ...runs.map(([k, v]) => `| ${k} | ${v} |`));
  else for (const [k, v] of runs) L.push(`  ${k}: ${v}`);
  if (plan.skipped.length) L.push('', `${md ? '**skipped**' : 'skipped'}: ${plan.skipped.join(', ')}`);
  return L.join('\n') + '\n';
}

// the browser suites of a plan: its shards' runs (ci/browser_shards.js's, file[#label]) and its named suites, sorted, each once
const suitesOfPlan = (plan) => [...new Set([...plan.browser.flatMap((id) => suitesOf(id)), ...(plan.suites || [])])].sort();
// the plan of the diff from commit from to head, read from git (its files, and its hooks, lines, runs and suites' entries);
// o: select's options besides those (full, glslDeep, sameBuild)
const planOf = (from, head, o = {}) => select(changedFiles(from, head), Object.assign({ hooksOf: (f) => hooksOfDiff(from, head, f), linesOf: (f) => linesOfDiff(from, head, f), runsOf: (f) => runsOfDiff(from, head, f), suitesOf: (f) => suitesOfDiff(from, head, f) }, o));

if (require.main === module) {
  const argv = process.argv.slice(2);
  const opt = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
  if (opt('--same-build')) {
    try { process.exit(sameBuild(opt('--same-build')) ? 0 : 10); } catch (e) { console.error(e.message); process.exit(2); }
  }
  const head = opt('--head', 'HEAD');
  let files, from = null;
  if (opt('--files')) files = opt('--files').split(',').map((s) => s.trim()).filter(Boolean);
  else {
    from = opt('--ref') ? git('rev-parse', '--verify', `${opt('--ref')}^{commit}`) : git('merge-base', opt('--base', 'origin/main'), head);
    files = changedFiles(from, head);
  }
  let same = null;
  if (from && !argv.includes('--no-build') && !opt('--full') && files.some(isApp)) {
    // (in a child whose output goes to stderr, so that --json and --github print only the plan)
    const r = spawnSync(process.execPath, [__filename, '--same-build', from], { cwd: ROOT, stdio: ['ignore', 2, 2] });
    if (r.status === 0 || r.status === 10) same = r.status === 0;
    else { console.error('the same-build check failed: the build counts as changed'); same = false; }
  }
  const o = { full: opt('--full'), glslDeep: opt('--glsl-deep'), sameBuild: same };
  const plan = from ? planOf(from, head, o) : select(files, Object.assign({ hooksOf: null, linesOf: null, runsOf: null, suitesOf: null }, o));
  if (argv.includes('--suites')) console.log(suitesOfPlan(plan).join('\n'));
  else if (argv.includes('--json')) console.log(JSON.stringify(plan, null, 1));
  else if (argv.includes('--github')) {
    // (why: one line, for whoever reads the plan's outputs: the reason of the whole gate, or what each path selected)
    const why = plan.full ? plan.why.join('; ') : plan.reasons.map((r) => `${r.path}: ${r.effect}`).join('; ');
    const out = [`tier=${plan.tier}`, `why=${why.replace(/[\r\n]+/g, ' ').slice(0, 4000)}`, `browser=${JSON.stringify(plan.browser)}`, `suites=${JSON.stringify(plan.suites)}`, `glsl=${JSON.stringify(plan.glsl)}`, `quality=${JSON.stringify(plan.quality)}`, `perf=${plan.perf}`,
      `quality_force=${plan.forceQuality ? '--force' : ''}`, `perf_force=${plan.forcePerf ? '--force' : ''}`];
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, out.join('\n') + '\n');
    console.log(out.join('\n'));
    console.log(format(plan, false));
    summary(format(plan, true));
  } else console.log(format(plan, false));
  if (argv.includes('--run')) {
    const steps = [[process.execPath, ['ci/snapshots.js']], [process.execPath, ['ci/unit.js']]];
    if (plan.browser.length || plan.suites.length) steps.push([PY, ['build.py']], ...plan.browser.map((id) => [process.execPath, ['ci/browser.js', '--no-build', '--shard', id]]));
    if (plan.suites.length) steps.push([process.execPath, ['ci/browser.js', '--no-build', '--only', onlyOf(plan.suites)]]);
    let rc = 0;
    for (const [cmd, a] of steps) { console.log(`\n== ${path.basename(cmd)} ${a.join(' ')}`); if (run(cmd, a) !== 0) rc = 1; }
    if (plan.glsl.length || plan.quality.length || plan.perf) console.log('\n(GLSL, quality and perf too: node ci/gate.js --tier, or node ci/gate.js for the whole gate)');
    process.exit(rc);
  }
}
module.exports = { MAP, AREAS, CHIP, GL_UNIFORM, GLSL_JOBS, GLSL_CORE_JOBS, select, rowOf, globRe, hookCallers, hooksOfDiff, runsOfDiff, suitesOfDiff, suitesOfPlan, planOf };
