'use strict';
// The steps view's quick test of a ring cell beside the log-polar grids (src/app/19-steps-prelp.js svLpBeside, with
// svLpBesideOf and svLpVerts), taken from the app's text with the exact test it stands in for (svLpPast's parts, each held
// by a grid: svLpHeld, svLpHolds, svLpBand), clipWin [-1, 1] x [-1, 1]:
//  * a corner exactly on a clipWin line and past the grid's r2 is a vertex of a part past clipWin: the cell is not
//    answered 1 (2: the corners past clipWin are within r2, the rest is left to the exact test), on the x and the y
//    lines alike, and the exact test leaves it in too; control: the same cell with that corner within r2 is answered 1;
//  * answering 1 implies the exact test: over the cells of a ring of triangles about clipWin (a whole-plane mesh's
//    out to 3 each way, at three cell sizes), beside a set of grids round the whole turn (and one that is not), with no
//    sheet key window and with one (its band), every cell answered 1 the exact test leaves out too, and the test answers
//    1 for some of them in each case (it is not empty). The cells the exact test leaves out and the quick test does not
//    are counted (info), not checked: those go on to the exact test in svPreLpRing.
// Run: node test/t_lp_beside.js
const vm = require('vm');
const { source, fnText } = require('./src_text');
let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, typeof info === 'string' ? info : JSON.stringify(info)); } else if (process.env.V) console.log('ok  ', name); };
const APP = source('app.js');
// a const arrow of the app's: from its line to the line that closes it at the same indent
const constText = (name) => {
  const m = new RegExp(`^( *)const ${name} = [^\\n]*$`, 'm').exec(APP);
  check(`${name}: in the app`, !!m);
  if (!m) return '';
  if (!/\{$/.test(m[0])) return m[0];
  const end = APP.indexOf(`\n${m[1]}};`, m.index);
  return APP.slice(m.index, end + m[1].length + 4);
};
const band = /^ *const SV_PRE_OWN = [^\n]*SV_PRE_BAND = [\d.]+;$/m.exec(APP);
check('SV_PRE_BAND: in the app', !!band);
const W = { x0: -1, x1: 1, y0: -1, y1: 1 };
const sb = { Math, clipWin: W };
vm.createContext(sb);
vm.runInContext([band ? band[0] : '', constText('svLpBand'), constText('svLpHeld'),
  ...['segDist', 'svLpBandM', 'svLpClip', 'svLpHolds', 'svLpNear', 'svLpPast', 'svLpBesideOf', 'svLpVerts', 'svLpBeside'].map((f) => fnText(APP, f)),
  'Object.assign(globalThis, { svLpBesideOf, svLpBeside, svLpPast, svLpHeld });'].join('\n'), sb);
const { svLpBesideOf, svLpBeside, svLpPast, svLpHeld } = sb;
const grid = (c, r2, o = {}) => ({ id: `${c}|${r2}`, lp: Object.assign({ c, r1: 1e-3, r2, inner: true, t0: 0, t1: 2 * Math.PI, NR: 64, NT: 128 }, o) });
const quick = (lps, k, t) => svLpBeside(svLpBesideOf(lps, k), t[0][0], t[0][1], t[1][0], t[1][1], t[2][0], t[2][1]);
const exact = (lps, k, t) => svLpPast(t, (part) => svLpHeld(lps, part, k));

// a corner on a clipWin line past r2
{
  const lps = [grid([0, 0], 1.2)];
  for (const [tag, t, ctl] of [
    ['x = x1', [[1.1, 0], [1, 0.9], [0.5, 0]], [[1.1, 0], [1, 0.5], [0.5, 0]]],
    ['y = y1', [[0, 1.1], [0.9, 1], [0, 0.5]], [[0, 1.1], [0.5, 1], [0, 0.5]]],
  ]) {
    const q = quick(lps, null, t), qc = quick(lps, null, ctl);
    check(`a corner on the line ${tag}, past r2 (|${t[1]}| ${Math.hypot(...t[1]).toFixed(3)} > 1.2): not answered 1 (2), and the exact test keeps it`, q === 2 && !exact(lps, null, t), { q, exact: exact(lps, null, t) });
    check(`control: that corner within r2 (${ctl[1]}): answered 1, and the exact test leaves it out`, qc === 1 && exact(lps, null, ctl), { qc, exact: exact(lps, null, ctl) });
  }
}

// answering 1 implies the exact test
{
  let seed = 12345;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const sets = [
    ['one grid at the window\'s right edge', [grid([1.05, 0.2], 0.9)]],
    ['grids at a corner, a side and inside', [grid([1.1, 1.1], 1.3), grid([-1.2, 0], 0.7), grid([0.3, -0.4], 2.2)]],
    ['a whole-turn grid and one that is not', [grid([0, 1.2], 1.1), grid([0, -1.2], 1.1, { t0: 0.2, t1: 3, inner: false })]],
    ['grids at random', Array.from({ length: 4 }, () => grid([4 * rnd() - 2, 4 * rnd() - 2], 0.4 + 2 * rnd()))],
  ];
  const keys = [['no key window', null], ['a key window and its band', { win: { x0: -0.3, x1: 0.4, y0: -0.2, y1: 0.5 }, R: 2 }]];
  for (const [stag, lps] of sets) {
    for (const [ktag, k] of keys) {
      let ones = 0, wrong = 0, missed = 0, cells = 0;
      const first = [];
      for (const h of [0.37, 0.21, 0.113]) {
        for (let y = -3; y < 3; y += h) {
          for (let x = -3; x < 3; x += h) {
            const a = [x, y], b = [x + h, y], c = [x + h, y + h], d = [x, y + h];
            for (const t of [[a, b, c], [a, c, d]]) {
              cells++;
              const q = quick(lps, k, t), e = exact(lps, k, t);
              if (q === 1) { ones++; if (!e) { wrong++; if (first.length < 3) first.push(t); } } else if (e) missed++;
            }
          }
        }
      }
      check(`${stag}, ${ktag}: every cell answered 1 the exact test leaves out too (${ones} answered 1 of ${cells}; ${missed} left out by the exact test alone)`, ones > 0 && wrong === 0, { ones, wrong, first });
    }
  }
}

console.log(bad ? `${bad} of ${n} failed` : `${n}/${n} passed`);
process.exit(bad ? 1 : 0);
