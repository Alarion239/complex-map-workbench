#!/usr/bin/env python3
"""Builds dist/inv-bench.html: the generated-program benchmark of the inverse renderer (SPEC 4.7, 13.10).

Inlines the app's pure modules and gl.js (src/cx.js, parse.js, funcs.js, invops.js, invpatterns.js, inverse.js, calc.js,
glslroots.js, glslchainj.js, glsllogs.js, glsl.js, region.js, gl.js) and test/inv_bench.js, which drives GLR.drawInverse with the programs glsl.js and gl.js generate (no
hand-written GLSL). Run it through a CDP daemon (test/cdp_kit): test/inv_bench_cmd.js.
"""
import pathlib
import sys

root = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root))
from tools.src_parts import source  # noqa: E402  (gl.js is joined from src/gl/, as build.py does)
src = root / 'src'
parts = [(root / 'test' / 'module_stubs.js').read_text(encoding='utf-8')] + [source(f, src, esm='strip') for f in ['cx.js', 'symbolic.js', 'parse.js', 'derivs.js', 'natpaths.js', 'sheets.js', 'formulasteps.js', 'funcs.js', 'newtray.js', 'zoompane.js', 'invrept.js', 'invops.js', 'invpatterns.js', 'inverse.js', 'calc.js', 'glslroots.js', 'glslrev.js', 'glslchainj.js', 'glsllogs.js', 'glslspecial.js', 'glsl.js', 'regionlines.js', 'region.js', 'palette.ts', 'gl.js']]
# (test/module_stubs.js: stand-ins for the modules left out, which the sources do not check for)
parts.append((root / 'test' / 'inv_bench.js').read_text())
js = '\n'.join(parts).replace('</script', '<\\/script')
html = f"""<!doctype html>
<html><head><meta charset="utf-8"><title>Inverse renderer benchmark</title>
<style>body{{font:13px ui-monospace,monospace;margin:16px;background:#fff;color:#111}}</style>
</head><body>
<pre id="out">ready</pre>
<script>
{js}
</script>
</body></html>
"""
out = root / 'dist' / 'inv-bench.html'
out.write_text(html)
print('wrote', out, len(html), 'bytes')
