'use strict';
// Bit-for-bit comparison of the NEWT ops' GPU output between a base build and this checkout's build, on the software
// renderer (test/newt_ab_cmd.js records every scene's raw float targets and settled canvas as hashes):
//   node ci/newt_ab.js [--base REF] [--keep] [--no-control]      REF defaults to origin/claude/funny-darwin-l5uis3
// Builds REF and the working tree, records both, and requires equal records: exit 1 on any differing target.
// Negative control: a third build of the working tree with the forward difference's step h (1e-3 (1 + |u|) in the Newton
// kit's _run, which its central difference for the members' derivative shares) moved to the next float32 must differ
// from the base in at least CONTROL_MIN of its targets, else the comparison cannot see a change and the run fails. A
// dual op's step takes no h (its derivative is the one the step writes with H), so the control also moves the derivative
// that step takes by two float32 steps (DUAL), and must change a target of a dual op's scene (DUAL_SCENE) when the
// record has one. A control target counts as changed only when both records hold it with different hashes (a scene the
// control build failed to record changes nothing; a control that holds none of the base's targets is not seen), and a
// control build whose recording suite failed fails the run.
// The control build also takes the trigonometric series out (TRIG_SCENES: the threshold of ix_asin's and ix_atan0's series moved to 0),
// and must change a target of a trig scene, and a run not narrowed requires the base to hold a target of each of them: the trig
// scenes' record is the canvas, 8 bits a channel, so a change of a few float bits in the series is not seen there (the control is a
// series taken out).
// The control build also moves the cube root of unity in the closed forms' Cardano (src/glslroots.js: its imaginary part to the
// next float32 but one), which every RAT3 and RAT4 root takes (RAT4's through its resolvent), and must change a target of a closed
// form's scene (RAT_SCENES) when the record has one.
// verdict(A, B, C, o) is the rule, exported for test/t_newt_ab_verdict.js; the run is the module's main.
// Needs the browser setup of ci/README.md (CHROME_BIN, CMW_ANGLE, CMW_CHROME_ARGS). CMW_NEWT_AB_ONLY narrows the scenes.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { ROOT, capture: sh, worktreeAt } = require('./lib');

const argv = process.argv.slice(2);
const opt = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const BASE = opt('--base', 'origin/claude/funny-darwin-l5uis3');
// The forward difference's step in src/glsl.js and its control value (1e-3 and 1.0000002e-3 are neighbouring float32s).
const FD = 'if (e == 0) h = 1e-3 *', FD_CONTROL = 'if (e == 0) h = 1.0000002e-3 *';
// the share of the targets the control must change: every Newton step but the dual op's takes h
const CONTROL_MIN = 0.25;
// The dual op's step in src/glsl.js and its control (the derivative times 1.0000002, 1 + 2^-22 in float32), and the
// recording's scene of a dual op (test/newt_ab_cmd.js: the Douady-Hubbard map's)
const DUAL = "${HD ? 'hx, d' :", DUAL_CONTROL = "${HD ? 'hx, d * 1.0000002' :", DUAL_SCENE = 'dh@';
// The trigonometric glides' scenes (test/newt_ab_cmd.js: cos, tan, sinh and cos at ×200, through the inverse walk's arcsin and
// arctan series). Their target is the canvas (the inverse pass draws to the canvas, 8 bits a channel): the scenes are recorded, and
// the series' removal is seen, but a change of a few float bits is not, so this is not a bit-for-bit check of those functions. The
// control's edit of them moves the series' threshold, |w| < 0.1 and |v| < 0.1 in ix_asin and ix_atan0, to 0, which brings the
// log form back for all of them.
const TRIG_SCENES = ['cos@', 'tan@', 'sinh@', 'cosx200@'];
const TRIG = ' < 0.01) return cx_', TRIG_CONTROL = ' < 0.0) return cx_';
// The trigonometric series' float record (test/newt_ab_cmd.js: the library's ix_asin, ix_asinh, ix_atan0, ix_atan, ix_atanh and the
// series cx_asinS and cx_atanS drawn into a float target at fixed inputs (|w| from 1e-6 to 3, the signed zeros, the series' switch at
// |w| = 0.1, the branch points and the cuts' sides), each function's raw float32 bits hashed): it is
// compared bit for bit like any target, so a change of a few float bits in any one of them is seen, where the scenes' 8-bit canvas
// shows it only where a scene's pixels reach it.
const TRIGBITS_SCENE = 'trigbits@';
// The closed forms' scenes (test/newt_ab_cmd.js: the RAT3 and RAT4 glides) and the control's edit of their Cardano
const RAT_SCENES = ['rat3@', 'rat4@'];
const RAT = '0.8660254037844386', RAT_CONTROL = '0.8660255';
// Files the recording needs in a tree that predates them.
const KIT = ['test/newt_ab_cmd.js', 'ci/suite_views.js', 'ci/browser_shards.js'];

const tmp = require.main === module ? fs.mkdtempSync(path.join(os.tmpdir(), 'newt_ab-')) : null;
const trees = [];
// A tree of `ref` (a worktree), or of the working tree's files when ref is null, the working tree's recording kit copied
// in, optionally edited by `edits` ({ file: (its text) => its edited text }).
const tree = (name, ref, edits = {}) => {
  const dir = path.join(tmp, name);
  if (ref) {
    trees.push(dir);
    worktreeAt(dir, ref, KIT);
  } else {
    fs.mkdirSync(dir);
    for (const f of sh('git', ['ls-files'], ROOT).out.split('\n').filter(Boolean)) {
      if (!fs.existsSync(path.join(ROOT, f))) continue;
      fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
      fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));
    }
    fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(dir, 'node_modules'));
    for (const f of KIT) fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));
  }
  for (const [f, edit] of Object.entries(edits)) {
    const p = path.join(dir, f), s = fs.readFileSync(p, 'utf8'), t = edit(s);
    if (t === s) throw new Error(`the control edit changed nothing in ${f}`);
    fs.writeFileSync(p, t);
  }
  return dir;
};
const record = (name, dir) => {
  const out = path.join(tmp, name + '.json');
  console.log(`${name}: building and recording in ${dir}`);
  if (!sh('python3', ['build.py'], dir).ok) throw new Error(name + ': build failed');
  const r = sh('node', ['ci/browser.js', '--no-build', '--only', '^newt_ab_cmd'], dir, { CMW_NEWT_AB_OUT: out });
  // (the renderer that drew the record: a run counts only on the one CI draws with)
  const drawn = r.out.split('\n').find((l) => /drawn by:/.test(l));
  if (drawn) console.log(`${name}: ${drawn}`);
  if (!fs.existsSync(out)) throw new Error(name + ': no record\n' + r.out.slice(-2000));
  if (!r.ok) console.log(name + ': the recording suite failed its own checks:\n' + r.out.split('\n').filter((l) => /FAIL/.test(l)).slice(0, 5).join('\n'));
  return { rec: JSON.parse(fs.readFileSync(out, 'utf8')), ok: r.ok };
};
// Targets that differ between two records, 'scene target': a target only one record holds counts (base against head)
const diff = (a, b) => {
  const d = []; let n = 0;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    for (const t of new Set([...Object.keys(a[k] || {}), ...Object.keys(b[k] || {})])) {
      n++;
      if (!a[k] || !b[k] || !a[k][t] || !b[k][t] || a[k][t].h !== b[k][t].h) d.push(`${k} ${t}`);
    }
  }
  return { n, d };
};
// Targets that both records hold, and those of them whose hashes differ (the control against the base)
const changed = (a, b) => {
  const d = []; let n = 0;
  for (const k of Object.keys(a)) {
    for (const t of Object.keys(a[k])) {
      if (!b[k] || !b[k][t]) continue;
      n++;
      if (a[k][t].h !== b[k][t].h) d.push(`${k} ${t}`);
    }
  }
  return { n, d };
};
// The run's verdict on the records A (base), B (head) and C (control, or null), each { rec, ok } -> { code, lines }
// o.narrowed: the run asked for some of the scenes (CMW_NEWT_AB_ONLY), so that the base need not hold every trig scene
function verdict(A, B, C, o = {}) {
  const ab = diff(A.rec, B.rec), ac = C ? changed(A.rec, C.rec) : null, lines = [];
  lines.push(`A/B: ${ab.n} targets compared, ${ab.d.length} differ${ab.d.length ? ': ' + ab.d.slice(0, 20).join('; ') : ''}`);
  const dual = Object.keys(A.rec).some((k) => k.startsWith(DUAL_SCENE)), nDual = ac ? ac.d.filter((k) => k.startsWith(DUAL_SCENE)).length : 0;
  const dualSeen = !ac || !dual || nDual > 0, seen = !!ac && C.ok && ac.n > 0 && ac.d.length >= CONTROL_MIN * ac.n && dualSeen;
  if (ac) {
    const why = !C.ok ? 'its recording suite failed' : !ac.n ? 'no target both records hold' : !dualSeen ? 'none of a dual op\'s' : `fewer than ${CONTROL_MIN * 100} %`;
    lines.push(`control: ${ac.d.length} of ${ac.n} targets (those both records hold) differ from the base, ${nDual} of them a dual op's${seen ? '' : ` (${why}: the comparison cannot see a change)`}`);
  }
  // (the trig scenes: each one's target is in the base's record, and the control moves one of them, else the trig series is not compared)
  const noTrig = o.narrowed ? [] : TRIG_SCENES.filter((p) => !Object.keys(A.rec).some((k) => k.startsWith(p) && Object.keys(A.rec[k]).length));
  if (noTrig.length) lines.push(`the base's record holds no target of ${noTrig.map((p) => p.slice(0, -1)).join(', ')}: the trigonometric series is not compared`);
  const trig = Object.keys(A.rec).some((k) => TRIG_SCENES.some((p) => k.startsWith(p))), nTrig = ac ? ac.d.filter((k) => TRIG_SCENES.some((p) => k.startsWith(p))).length : 0;
  const trigSeen = !ac || !trig || nTrig > 0;
  if (!trigSeen) lines.push('control: none of the trigonometric scenes\' targets differ from the base (the comparison cannot see a change in them)');
  // (the closed forms' scenes: when the base records one, the control moves one of their targets)
  const ratSeen = !ac || !Object.keys(A.rec).some((k) => RAT_SCENES.some((p) => k.startsWith(p))) || ac.d.some((k) => RAT_SCENES.some((p) => k.startsWith(p)));
  if (!ratSeen) lines.push('control: none of the closed forms\' scenes\' targets differ from the base (the comparison cannot see a change in them)');
  // (the float record: in the base's record, and moved by the control, else the series' bits are not compared)
  const noBits = !o.narrowed && !Object.keys(A.rec).some((k) => k.startsWith(TRIGBITS_SCENE) && Object.keys(A.rec[k]).length);
  if (noBits) lines.push('the base\'s record holds no float record of the trigonometric series: its bits are not compared');
  const bitsSeen = !ac || !Object.keys(A.rec).some((k) => k.startsWith(TRIGBITS_SCENE)) || ac.d.some((k) => k.startsWith(TRIGBITS_SCENE));
  if (!bitsSeen) lines.push('control: none of the trigonometric series\' float targets differ from the base (the comparison cannot see a change in their bits)');
  const code = ab.d.length || !ab.n || (ac && !seen) || !A.ok || !B.ok || noTrig.length || !trigSeen || !ratSeen || noBits || !bitsSeen ? 1 : 0;
  lines.push(code ? 'FAIL' : ac ? 'PASS: 0 differing bits, and the control is seen' : 'PASS: 0 differing bits (no control run)');
  return { code, lines };
}

function main() {
  let code = 0;
  try {
    const A = record('base', tree('base', BASE));
    const B = record('head', tree('head', null));
    const C = argv.includes('--no-control') ? null : record('control', tree('control', null, {
      'src/glsl.js': (s) => {
        if (!s.includes(FD) || !s.includes(DUAL) || !s.includes(TRIG)) throw new Error('the control edit finds no forward difference, no dual step or no trigonometric series threshold');
        return s.split(FD).join(FD_CONTROL).split(DUAL).join(DUAL_CONTROL).split(TRIG).join(TRIG_CONTROL);
      },
      'src/glslroots.js': (s) => s.split(RAT).join(RAT_CONTROL),
    }));
    const v = verdict(A, B, C, { narrowed: !!process.env.CMW_NEWT_AB_ONLY });
    console.log(v.lines.join('\n'));
    code = v.code;
  } catch (e) {
    console.log('FAIL ' + e.message);
    code = 1;
  } finally {
    if (!argv.includes('--keep')) {
      for (const d of trees) sh('git', ['worktree', 'remove', '--force', d], ROOT);
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }
  process.exit(code);
}

module.exports = { diff, changed, verdict, CONTROL_MIN, DUAL_SCENE, TRIG_SCENES, TRIGBITS_SCENE, RAT_SCENES };
if (require.main === module) main();
