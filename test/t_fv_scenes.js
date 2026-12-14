'use strict';
// tools/fv_scenes.js (#3065): each scene of the first-visit tools is the example its title names, whatever the example list's order.
//   node test/t_fv_scenes.js
const path = require('path');
const { scenes, TITLES } = require('../tools/fv_scenes.js');
const { exampleNames } = require('../ci/steps_scenes.js');
const root = path.join(__dirname, '..');
let fails = 0, rows = 0;
const ok = (name, pass, detail) => { rows++; if (!pass) { fails++; console.log('FAIL ' + name, detail === undefined ? '' : JSON.stringify(detail)); } };
const names = exampleNames(root), S = scenes(root);
const WANT = { default: null, sqrt: 'Square root and its sheets', log: 'Sheets of the logarithm', jouk: 'Joukowski airfoil', rept: 'The Mandelbrot set', masked: 'Strip to disc', annulus: 'Logarithm of an annulus' };
ok('the scenes', Object.keys(S).join() === Object.keys(WANT).join(), Object.keys(S));
for (const [k, title] of Object.entries(WANT)) {
  ok(`${k}: ${title === null ? "the page's own start (no example)" : `the example "${title}"`}`, S[k].title === title && (title === null ? S[k].example === null : names[S[k].example] === title), S[k]);
}
ok('masked is Inside regions, sqrt and log Everywhere, the others the page\'s own scope', S.masked.scope === 'in' && S.sqrt.scope === 'all' && S.log.scope === 'all' && !S.default.scope && !S.jouk.scope && !S.rept.scope);
{
  let err = '';
  const saved = TITLES.jouk.title;
  TITLES.jouk.title = 'No such example';
  try { scenes(root); } catch (e) { err = e.message; }
  TITLES.jouk.title = saved;
  ok('a title the example list does not hold is an error that names it', /No such example/.test(err), err);
}
console.log(fails ? `${fails} of ${rows} checks FAILED` : `t_fv_scenes: ${rows} passed, 0 failed`);
process.exit(fails ? 1 : 0);
