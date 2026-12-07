# #3244 probes (scratch branch, never to be merged)

Legs (CDP kit command files, copy one to test/zz_NAME_cmd.js and run `node ci/browser.js --only '^zz_NAME'`; results in .ci/browser/zz_NAME_cmd.js.json):
- speck_probe_template.js: counts specks in the log scene at u = 0.4, bare, whole frame, desk/phone x1/x4, under toggles (strip 0, preGrids, fix).
- speck_probe2_template.js: desk x4, speck pixels, their colours against plane b / plane a parked frames, and plane positions.
- speck_probe5/6/9: layer reads (needs the debug read in src/gl/05-frames-2d-draws.js: window.__lyrDump(x, y)): layers 0 and 1 at the specks, a window around them, a wide row across the cut.
- speck_probe12_template.js: the frame under the layers (window.__underVals, read in carryLayers before the composite, for window.__probeXY) with window.__noA (plane a's no-value picture left out, src/app/19-steps-arrive.js), restPaint 0 and plotsKeep 0.
- speck.json, speck2.json: the speck pixel lists (desk x4) the legs use.
- lyrdump.patch: the layer-read patch alone.
The definition of a speck: a pixel more than 12 levels off the exact frame in some channel, whose exact 3 x 3 varies by under 14 in each channel.
- speck_probe14_template.js (13: the same with alpha only): per-composite log (window.__compLog, written in carryLayers after each composite while window.__probeXY is set): n, m, w, the frame under and after, and each layer's texel at the probe pixels.
