  // ---------------- the steps view's glide frames near arrival: the departure plane's no-value colour fades out ----------------
  // Between two planes a pixel no point of the glide reaches shows plane b's picture with the departure plane's no-value colour over
  // it (plane a's NaN hatch where its map has no value at the pixel's point), which shrinks as the points arrive. Where no point ever
  // arrives (the Douady–Hubbard map's unit disc: the map sends the outside of the set to the outside of the disc) the hatch would hold
  // to the last glide frame and vanish at once at rest, plane b's own picture taking its place: a pop over a large part of the pane.
  // So its opacity falls from 1 to 0 over the glide's last SV_NOVALUE_FADE of u (smoothstep), and the frame at rest follows a frame
  // that already shows plane b's picture there. Its own frames' u alone sets it: the same at every zoom.
  const SV_NOVALUE_FADE = 0.3;
  // plane a's no-value colour's opacity in the glide frame at u
  function svNoValueA(u) {
    const t = Math.min(1, Math.max(0, (1 - u) / SV_NOVALUE_FADE));
    return t * t * (3 - 2 * t);
  }
  // the planes' plots under a frame's carried colour, drawn now (with no kept layer of their key): plane a's no-value colour over
  // plane b's picture, both under what the frame holds (drawColorPlot's under). A faded no-value colour cannot be drawn under (its
  // opacity is a blend of its own), so the two are drawn into a layer of their own first, the fade there, and the layer under
  // (layerInto, layerDraw's under); where that cannot be kept, the faded colour is left out
  const SV_PLOTS_NOW = 'svPlotsNow';
  function svPlotsUnderNow(plot, a, b, u) {
    const f = svNoValueA(u);
    if (f < 1 && GLR.layerInto(SV_PLOTS_NOW)) {
      try { if (SV.restPaint !== 0) plot(b, 1); plot(a, f, true); } finally { GLR.layerInto(null); }
      if (GLR.layerDraw(SV_PLOTS_NOW, true)) return;
    }
    if (f >= 1) plot(a, 1, true, true);
    if (SV.restPaint !== 0) plot(b, 1, false, true);
  }
