#!/usr/bin/env python3
"""Builds look3166/index.html from the PNGs and info.json that test/look3166_cmd.js wrote (run once per CMW_DPR; copy /tmp/look3166/dpr*/ to look3166/)."""
import json, pathlib
root = pathlib.Path(__file__).parent
rows = []
for dpr in (1, 2):
    d = root / f'dpr{dpr}'
    if not (d / 'info.json').exists(): continue
    info = json.load(open(d / 'info.json'))
    by = {f['name']: f for f in info['frames']}
    for t in ('025', '05', '075'):
        m, w = by[f'meshes_t{t}.png'], by[f'walked_t{t}.png']
        rows.append((dpr, t, m, w))
def label(t, m): return {'025': 't = 0.25', '05': 't = 0.5', '075': 't = 0.75'}[t]
html = ['''<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>#3166: meshes against the Newton step walked in place</title>
<style>
:root{--bg:#fff;--fg:#1b1f24;--mut:#59636e;--bd:#d0d7de;--ac:#0969da}
@media (prefers-color-scheme:dark){:root{--bg:#0d1117;--fg:#e6edf3;--mut:#8b949e;--bd:#30363d;--ac:#58a6ff}}
body{background:var(--bg);color:var(--fg);font:15px/1.5 system-ui,sans-serif;margin:0 auto;max-width:1200px;padding:0 16px 48px}
h1{font-size:22px}h2{font-size:17px;margin-top:32px}.mut{color:var(--mut)}
table.t{border-collapse:collapse;margin:8px 0}table.t td,table.t th{border:1px solid var(--bd);padding:4px 10px;text-align:right}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:8px 0 20px}
figure{margin:0}figure img{width:100%;height:auto;border:1px solid var(--bd);image-rendering:auto}
figcaption{font-size:13px;color:var(--mut)}
@media (max-width:700px){.pair{grid-template-columns:1fr}}
</style>
<h1>#3166: the carried meshes (today) next to the Newton step walked in place</h1>
<p>Steps <code>[z⁵ + z, Cayley]</code>, <b>All at once</b>, colour from z, Everywhere, 1200 × 800, source scale 90. Left: the carried meshes, what the page draws today (the reason &ldquo;a Newton step before the span&rsquo;s last&rdquo;). Right: the Newton step walked in place, the exact inverse path (ops <code>NEWT MOB</code>), with the span path&rsquo;s two refusals lifted on a scratch build. Each pair is the same glide held at the same x (shown under each picture). Pictures: llvmpipe 1.4.318.</p>
<p><b>In short:</b> the meshes are not the same picture as the walked-in-place column, and not only by a little. At t = 0.25 they agree except that the meshes&rsquo; region edges have stair-steps, a notch and a thin sliver the walked picture does not (crops A and B below). At t = 0.5 and 0.75 the walked-in-place column fills only a closed region round the centre and leaves a flat amber fill over the rest (about 58 % and 75 % of the pane), where the meshes draw the whole plane. The step&rsquo;s own roots-pass glide fills the whole pane, so the amber is a limit of the walk in place, not of exactness. Details and crops after the pictures.</p>
<h2>Timing (p1perf, #3166 and #1742 closing note; lavapipe)</h2>
<p class="mut">ms between moving frames, median / p95. All three rows are lavapipe, a CPU rasterizer, where the roots pass scales 3.6&times; from dpr 1 to 2 and the meshes 1.6&times;; the M4&rsquo;s dpr-2 ratio is unmeasured.</p>
<table class="t"><tr><th style="text-align:left">[z⁵ + z, Cayley], All at once</th><th>dpr 1</th><th>dpr 2</th></tr>
<tr><td style="text-align:left">the Newton step walked in place</td><td>341 / 393</td><td>1284 / 1386</td></tr>
<tr><td style="text-align:left">the meshes (today)</td><td>194 / 222</td><td>317 / 373</td></tr>
<tr><td style="text-align:left">the step&rsquo;s own roots-pass glide (step [z⁵ + z] 0 → 1 alone)</td><td>171 / 196</td><td>616 / 677</td></tr></table>
''']
cur = None
for dpr, t, m, w in rows:
    if dpr != cur:
        html.append(f'<h2>dpr {dpr}</h2>'); cur = dpr
    html.append(f'<div class="pair"><figure><img src="dpr{dpr}/{m["name"]}" alt="meshes, {label(t,m)}, dpr {dpr}"><figcaption>the meshes (today): {label(t,m)} of the glide, x = {m["rec"]["x"]:.4f}</figcaption></figure>'
                f'<figure><img src="dpr{dpr}/{w["name"]}" alt="walked in place, {label(t,w)}, dpr {dpr}"><figcaption>the Newton step walked in place: x = {w["rec"]["x"]:.4f}</figcaption></figure></div>')
import os
if os.path.exists(root / 'notes.html'): html.append(open(root / 'notes.html').read())
for dpr in (1, 2):
    info = json.load(open(root / f'dpr{dpr}' / 'info.json'))
    rt = {f['name']: f for f in info['frames'] if f.get('arm') == 'roots'}
    html.append(f'<h3>dpr {dpr}</h3><div class="pair" style="grid-template-columns:repeat(3,1fr)">' + ''.join(f'<figure><img src="dpr{dpr}/{n}" alt=""><figcaption>x = {rt[n]["rec"]["x"]:.4f}</figcaption></figure>' for n in sorted(rt)) + '</div>')
(root / 'index.html').write_text('\n'.join(html), encoding='utf-8')
print('wrote', root / 'index.html')
