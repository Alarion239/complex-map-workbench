  // The sheet key's GLSL functions, which the mesh key (preKeyS, 01-state-glsl-2d.js) and the inverse pass (ixSheetKey,
  // 02-glsl-inverse.js) both include, the CPU's Inverse.sheetKey:
  //  - keyRamp(t): the pole term s_h(t) of t = log2(rs / |z - p|), InvPatterns.keyRamp with its KEY_RAMP_H: 0 for
  //    t <= -h, (t + h)^2 / 4h for |t| < h, t for t >= h;
  //  - keyLog2p1(x): log2(1 + x) for x >= 0, the distance term, the CPU's Math.log2(1 + x). float32's 1 + x rounds D in
  //    steps of 1.7e-7 whatever its size, which orders two keys within the tie band of each other and steps their sheets'
  //    boundary (#3939); below x = 1 it is 2 atanh(x / (2 + x)) by its series instead, within about one part in 1e7 of D
  const KEY_RAMP_H = 0.125;
  const KEY_RAMP = `const float KEY_RAMP_H = ${KEY_RAMP_H.toFixed(6)};
float keyRamp(float t) { return t >= KEY_RAMP_H ? t : t <= -KEY_RAMP_H ? 0.0 : (t + KEY_RAMP_H) * (t + KEY_RAMP_H) / (4.0 * KEY_RAMP_H); }
float keyLog2p1(float x) { if (x > 1.0) return log2(1.0 + x); float s = x / (2.0 + x), q = s * s; return 2.8853900817779268 * s * (1.0 + q * (0.33333333 + q * (0.2 + q * (0.14285714 + q * (0.11111111 + q * (0.09090909 + q * 0.07692308)))))); }
`;
