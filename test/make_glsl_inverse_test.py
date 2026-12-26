#!/usr/bin/env python3
"""Builds dist/glsl-inverse-test.html: the GLSL parity test of the inverse renderer (SPEC 12.2).

Inlines src/cx.js, parse.js, funcs.js, invops.js, invpatterns.js, inverse.js, calc.js, reversion.js, glslroots.js, glslrev.js, glslchainj.js, glsllogs.js, glsl.js, region.js, gl.js, the
REGION_FS fixtures (test/fixtures/region_fs_*.glsl: recorded before P2 from the pre-change gl.js, re-recorded in P3 with the
reviewed pattern-8 addition; the pre-P3 ones are region_fs_*.pre-p3.glsl) and test/glsl_inverse_test.js.
Run in headless Chrome (test/cdp_kit): test/glsl_inverse_cmd.js; results in window.__invTest.
"""
import json
import pathlib
import sys

root = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root))
from tools.src_parts import source  # noqa: E402  (gl.js is joined from src/gl/, as build.py does)
src = root / 'src'
parts = [(root / 'test' / 'module_stubs.js').read_text(encoding='utf-8')] + [source(f, src, esm='strip') for f in ['cx.js', 'symbolic.js', 'parse.js', 'derivs.js', 'natpaths.js', 'sheets.js', 'formulasteps.js', 'funcs.js', 'newtray.js', 'zoompane.js', 'invrept.js', 'invops.js', 'invpatterns.js', 'inverse.js', 'calc.js', 'reversion.js', 'glslroots.js', 'glslrev.js', 'glslchainj.js', 'glsllogs.js', 'glslspecial.js', 'glsl.js', 'regionlines.js', 'region.js', 'constrpoc.js', 'constrortho.js', 'constr.js', 'palette.ts', 'gl.js']]   # (constr.js: the exact-form rows)
# (test/module_stubs.js: stand-ins for the modules left out, which the sources do not check for)
fx = {k: (root / 'test' / 'fixtures' / f'region_fs_{k}.glsl').read_text(encoding='utf-8') for k in ['flat', 'sphere']}
parts.append('window.__REGION_FS_FIXTURES = ' + json.dumps(fx) + ';')
parts.append((root / 'test' / 'glsl_tiers.js').read_text(encoding='utf-8'))   # (the tiers and parts: before the page's own test)
parts.append((root / 'test' / 'glsl_inverse_test.js').read_text(encoding='utf-8'))
js = '\n'.join(parts).replace('</script', '<\\/script')
html = f"""<!doctype html>
<html><head><meta charset="utf-8"><title>Inverse walker GPU vs CPU</title>
<style>body{{font:13px ui-monospace,monospace;margin:16px;background:#fff;color:#111}}pre{{white-space:pre-wrap}}</style>
</head><body>
<h3>Inverse walker: GPU vs CPU (SPEC 12.2)</h3>
<pre id="out">call __invTestRun()</pre>
<script>
{js}
</script>
</body></html>
"""
out = root / 'dist' / 'glsl-inverse-test.html'
out.write_text(html, encoding='utf-8')
print('wrote', out, len(html), 'bytes')
