// The app's modules bundled into one script (issue #20, phase 4): esbuild from src/main.js, the split files joined; and
// the series-reversion worker's own bundle, as a string in it.
//   node tools/bundle.mjs --mode test|pub --out FILE [--map FILE]
// --map: the bundle's source map too (an external one: the bundle's text is the same with or without it), for
// ci/suite_reach.js, which maps the functions a suite ran to their files
import { build } from 'esbuild';
import { createRequire } from 'module';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
// (fileURLToPath, not the URL's pathname: on Windows that is /D:/..., and a space is %20)
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { source, parts } = require(path.join(ROOT, 'test', 'src_text.js'));
const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const mode = arg('--mode', 'test'), out = arg('--out', path.join(ROOT, 'dist', `bundle-${mode}.js`)), mapOut = arg('--map', null);
const { BLOCK: HOOK } = require(path.join(ROOT, 'tools', 'hook_marker.js'));   // the test hooks the published bundle drops
const SRC = path.join(ROOT, 'src');
const plugin = {
  name: 'cmw-src',
  setup(b) {
    // a split file (src/app/, src/gl/) resolves to src/<name>.js, which onLoad joins from its parts (src/gl.js, a stand-in
    // for node, is never read)
    b.onResolve({ filter: /^\.\/[^/]+\.js$/ }, (a) => (parts(a.path.slice(2), SRC) ? { path: path.join(SRC, a.path.slice(2)) } : undefined));
    // (a TypeScript module of src/ too, which esbuild's ts loader strips: its test hooks go like a .js file's)
    b.onLoad({ filter: /[\\/]src[\\/][^\\/]+\.[jt]s$/ }, (a) => {
      const f = path.basename(a.path);
      // (LF line ends: a Windows checkout has CRLF, which Python's text mode hides, and HOOK expects \n)
      let text = (parts(f, SRC) ? source(f, SRC) : fs.readFileSync(a.path, 'utf8')).replace(/\r\n/g, '\n');
      if (f === 'expose.js' && mode === 'pub') return { contents: '', loader: 'js' };   // the test page's globals only
      if (mode === 'pub') text = text.replace(HOOK, '\n');
      return { contents: text, loader: f.endsWith('.ts') ? 'ts' : 'js' };
    });
  },
};
// the series-reversion worker (src/revworker.js, #1937), bundled on its own and minified: the page starts it from its
// text, globalThis.CMW_REV_WORKER (GlideRev)
const wr = await build({ entryPoints: [path.join(SRC, 'revworker.js')], bundle: true, format: 'iife', target: 'es2022', charset: 'utf8', write: false, plugins: [plugin], logLevel: 'warning', legalComments: 'none', minify: true });
const r = await build({ entryPoints: [path.join(SRC, 'main.js')], bundle: true, format: 'iife', target: 'es2022', charset: 'utf8', write: false, plugins: [plugin], logLevel: 'warning', legalComments: 'none', sourcemap: mapOut ? 'external' : false, outdir: mapOut ? path.dirname(out) : undefined,
  define: { 'globalThis.CMW_REV_WORKER': JSON.stringify(wr.outputFiles[0].text) } });
const js = r.outputFiles.find((o) => !o.path.endsWith('.map'));
fs.writeFileSync(out, js.text);
if (mapOut) fs.writeFileSync(mapOut, r.outputFiles.find((o) => o.path.endsWith('.map')).text);
console.log(`bundle ${mode}: ${js.text.length} bytes -> ${path.relative(ROOT, out)}${mapOut ? ` (its map: ${path.relative(ROOT, mapOut)})` : ''}`);
