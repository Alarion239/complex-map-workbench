'use strict';
// The scenes of the first-visit tools (#3065: frame_hashes.js, inv_inventory.js), each by the title of the example it loads. The page loads an
// example by its place in its list (__cmwExample(i)), so the index is looked up from the titles in the source (ci/steps_scenes.js:
// exampleNames) and never written as a number: a list that changes under a number loads another scene. default is the page's own start.
//   scenes([root])   { name: { title, example, scope } } with example the index in the example list (null for the page's start); throws for
//                    a title the list does not hold
const path = require('path');
const { exampleNames } = require('../ci/steps_scenes.js');
const TITLES = {
  default: { title: null, scope: null },
  sqrt: { title: 'Square root and its sheets', scope: 'all' },
  log: { title: 'Sheets of the logarithm', scope: 'all' },
  jouk: { title: 'Joukowski airfoil', scope: null },
  rept: { title: 'The Mandelbrot set', scope: null },
  masked: { title: 'Strip to disc', scope: 'in' },
  annulus: { title: 'Logarithm of an annulus', scope: null }
};
function scenes(root = path.resolve(__dirname, '..')) {
  const names = exampleNames(root), out = {};
  for (const [k, v] of Object.entries(TITLES)) {
    const example = v.title == null ? null : names.indexOf(v.title);
    if (example === -1) throw new Error(`fv_scenes: no example titled "${v.title}" (scene ${k})`);
    out[k] = { title: v.title, example, scope: v.scope };
  }
  return out;
}
module.exports = { scenes, TITLES };
