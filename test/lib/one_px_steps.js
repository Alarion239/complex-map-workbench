// The one-pixel step measure of a glide's start front (#3936's; steps_key_fade_lens_cmd.js and steps_cert_rim_cmd.js),
// as plain functions over decoded frames (png.js: { img: { w, h, data, ch }, win }, win the pane's view [cx, cy, s]).
// An expression for eval, as pixel_diff.js is:
// `const { steps1, newSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'one_px_steps.js'), 'utf8'))`.
// - steps1(f, T, cutR): frame f's one-pixel steps at threshold T, a mask over the pairs (i, i + 1) across (bit 1) and
//   down (bit 2), set where the pair is more than T levels apart (any channel) and the pixel beyond each side of it
//   moves at most STEP_SIDE of that, off cutR rows about the axis row (the cut's image, a genuine discontinuity);
//   answers { m, W, H };
// - newSteps(a, b, disc, r): the steps of mask a that mask b has none of (the same direction) within 1 px, each
//   direction counted: { out, disc }, those beyond and within r px of the pixel disc ([x, y]);
// - STEP_DISC, STEP_DISC_R: #4101's disc in #canvasL (848 × 620) at s 90 of the [Joukowski, Cayley, z⁵ − 2z + 1] scene,
//   its centre (the image of the zoom's p) and its rim's reach at k 4-11 (px).
(() => {
  const STEP_SIDE = 0.1, STEP_DISC = [503, 311], STEP_DISC_R = 64;
  const steps1 = (f, T, cutR) => {
    const { w: W, h: H, data: b, ch } = f.img, ay = Math.round(H / 2 + f.win[1] * f.win[2]), m = new Uint8Array(W * H);
    const d = (i, j) => Math.max(Math.abs(b[i] - b[j]), Math.abs(b[i + 1] - b[j + 1]), Math.abs(b[i + 2] - b[j + 2]));
    const off = (y) => Math.abs(y - ay) > cutR;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = ch * (y * W + x);
        if (off(y) && x >= 1 && x + 2 < W) {
          const J = d(i, i + ch);
          const flat = d(i - ch, i) <= STEP_SIDE * J && d(i + ch, i + 2 * ch) <= STEP_SIDE * J;
          if (J > T && flat) m[y * W + x] |= 1;
        }
        if (off(y) && off(y + 1) && y >= 1 && y + 2 < H) {
          const J = d(i, i + ch * W);
          const flat = d(i - ch * W, i) <= STEP_SIDE * J && d(i + ch * W, i + 2 * ch * W) <= STEP_SIDE * J;
          if (J > T && flat) m[y * W + x] |= 2;
        }
      }
    }
    return { m, W, H };
  };
  const newSteps = (a, b, disc, r) => {
    const { m, W, H } = a, n = b.m, c = { out: 0, disc: 0 };
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const k = y * W + x, v = m[k];
        if (!v) continue;
        const across = (x > 0 ? n[k - 1] : 0) | (x + 1 < W ? n[k + 1] : 0);
        const near = n[k] | across | (y > 0 ? n[k - W] : 0) | (y + 1 < H ? n[k + W] : 0);
        const at = Math.hypot(x + 0.5 - disc[0], y + 0.5 - disc[1]) <= r ? 'disc' : 'out';
        if (v & 1 && !(near & 1)) c[at]++;
        if (v & 2 && !(near & 2)) c[at]++;
      }
    }
    return c;
  };
  return { steps1, newSteps, STEP_SIDE, STEP_DISC, STEP_DISC_R };
})()
