  // ---------------- phase LUT: 256 x 32 RGBA8, oklch(L, min(0.13, 0.97 Cmax(L, h)), h), h = 29 deg + arg ----------------
  const LUT_W = 256, LUT_H = 32;
  let lutData = null, lutTex = null;
  function oklabLin(L, a, b) {
    const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = L - 0.0894841775 * a - 1.2914855480 * b;
    const l = l_ * l_ * l_, m = m_ * m_ * m_, s = s_ * s_ * s_;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
  }
  const enc1 = (x) => { x = clamp(x, 0, 1); return x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055; };
  const inGamut = (c) => c[0] >= -1e-7 && c[1] >= -1e-7 && c[2] >= -1e-7 && c[0] <= 1 + 1e-7 && c[1] <= 1 + 1e-7 && c[2] <= 1 + 1e-7;
  function cmax(L, h) {
    const ca = Math.cos(h), sa = Math.sin(h);
    let lo = 0, hi = 0.37;
    for (let i = 0; i < 24; i++) { const m = 0.5 * (lo + hi); if (inGamut(oklabLin(L, m * ca, m * sa))) lo = m; else hi = m; }
    return lo;
  }
  function lutBytes() {
    if (lutData) return lutData;
    const d = new Uint8Array(LUT_W * LUT_H * 4);
    const h0 = 29 * Math.PI / 180;
    for (let j = 0; j < LUT_H; j++) {
      const L = 0.05 + 0.93 * j / (LUT_H - 1);
      for (let i = 0; i < LUT_W; i++) {
        const h = h0 + 2 * Math.PI * (i + 0.5) / LUT_W;
        const C = Math.min(0.13, 0.97 * cmax(L, h));
        const c = oklabLin(L, C * Math.cos(h), C * Math.sin(h));
        const o = 4 * (j * LUT_W + i);
        d[o] = Math.round(enc1(c[0]) * 255); d[o + 1] = Math.round(enc1(c[1]) * 255); d[o + 2] = Math.round(enc1(c[2]) * 255); d[o + 3] = 255;
      }
    }
    return (lutData = d);
  }
  function lut() {
    if (lutTex) return lutTex;
    lutTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, lutTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, LUT_W, LUT_H, 0, gl.RGBA, gl.UNSIGNED_BYTE, lutBytes());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return lutTex;
  }
  // JS mirror of wheel(arg, L) (same texels, bilinear), for legends and readout swatches: sRGB floats
  function phaseRGB(arg, L) {
    const d = lutBytes();
    const u = (((arg / (2 * Math.PI)) % 1) + 1) % 1 * LUT_W - 0.5;
    const v = clamp((L - 0.05) / 0.93, 0, 1) * (LUT_H - 1);
    const i0 = Math.floor(u), fu = u - i0, j0 = Math.min(LUT_H - 2, Math.floor(v)), fv = v - j0;
    const at = (i, j, k) => d[4 * (j * LUT_W + ((i % LUT_W) + LUT_W) % LUT_W) + k] / 255;
    const out = [0, 0, 0];
    for (let k = 0; k < 3; k++) {
      const a = at(i0, j0, k) * (1 - fu) + at(i0 + 1, j0, k) * fu, b = at(i0, j0 + 1, k) * (1 - fu) + at(i0 + 1, j0 + 1, k) * fu;
      out[k] = a * (1 - fv) + b * fv;
    }
    return out;
  }
