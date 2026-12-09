// The lines' template (src/gl/04-line-pieces.js, lineTemplateData): drawLines draws each piece's two triangles by an
// index into the template's 6 vertices a piece. Drawn by the index, every triangle is the one drawn in vertex order,
// vertex for vertex (the same 8 floats, so the same vertex shader outputs, the same provoking vertex), in the same
// order: the picture is the same. And the index names 4 distinct vertices a piece of the 6 it draws, so where the GPU
// keeps a shaded vertex for its next use, a piece's vertex shader runs 4 times, not 6.
// Run: node test/t_line_pieces.js
const ctx = require('./lib/gl_vm').loadGL();
const { GLR } = ctx;
let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, info); } };
const make = GLR._src && GLR._src.lineTemplateData;
check('GLR._src.lineTemplateData: the lines\' template as data, with its index', typeof make === 'function');
for (const M of typeof make === 'function' ? [1, 2, 3, 4, 8, 16, 33, 64] : []) {
  const { data, pts, ix } = make(M), V = data.length / 8;
  const vert = (i) => data.slice(8 * i, 8 * i + 8).join(',');
  check(`M ${M}: 6 vertices a piece, M + 1 points and M midpoints`, V === 6 * M && pts.length === 2 * (2 * M + 1), { V, P: pts.length / 2 });
  check(`M ${M}: the index draws as many vertices as the template has`, ix.length === V, ix.length);
  let same = 0;
  for (let j = 0; j < V; j++) if (ix[j] < V && vert(ix[j]) === vert(j)) same++;
  check(`M ${M}: every vertex the index draws is the template's vertex in that place (the same triangles, in order)`, same === V, `${same} of ${V}`);
  const distinct = new Set(ix).size;
  check(`M ${M}: the index names 4 distinct vertices a piece, 4M, of the 6M it draws`, distinct === 4 * M, `${distinct} of ${V}`);
  let own = true;
  for (let k = 0; k < M; k++) for (let i = 0; i < 6; i++) if (Math.floor(ix[6 * k + i] / 6) !== k) own = false;
  check(`M ${M}: each piece's index names its own vertices`, own);
}
console.log(`${bad ? 'FAIL' : 'ok'}: ${n - bad} of ${n} checks`);
process.exit(bad ? 1 : 0);
