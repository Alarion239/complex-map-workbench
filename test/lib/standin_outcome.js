// The ratchets steps_standin_tie_cmd.js holds a case's stand-in pass to, by the settled linked frame (#3843, #3969). An expression
// for eval in a suite: `const { judge, envelope } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'standin_outcome.js'), 'utf8'))`.
// The linked frame settles one of several ways on the same stand-in, by its timing, and each way (an outcome, known by the linked
// frame's hash) has its own ratchets: far, far16, at scale 360 pop, away16, and off, the pixels of the stand-in before its pass
// that differ from the linked frame's (a feature of the linked frame alone: the stand-in before the pass is the same in every
// run, and the pass has not run).
// judge(T, hash, off, hashed) -> { R, by }: the ratchets R for a frame of the case with outcomes T (hash -> ratchets), the linked
// frame's hash and its off, and by, how R was chosen:
// - a known hash (hashed: the renderer is llvmpipe, whose hashes they are): its outcome's;
// - an unknown hash in a case with one mode, or on a renderer whose hashes are not llvmpipe's: the envelope of the case's outcomes
//   (each value's largest), listed by the suite;
// - an unknown hash in a bimodal case (an outcome whose far is under half the envelope's far; the envelope there is loose: a
//   pass that regresses the lower mode's frame to a far under the envelope's passes): the outcome whose off the frame's matches
//   within OFF_TOL (the frame shows it belongs to that mode), else the lower mode's values (each value's smallest over the
//   outcomes, a key an outcome leaves out counting as its 0: it is the lower outcome's own values; pop, whose absence is no check,
//   the least given). A frame of the worse mode under a hash no run settled on, whose off matches no outcome's, then fails by the
//   lower mode's ratchets and the table is read again.
({
  OFF_TOL: 0.03,
  envelope(T) { const e = {}; for (const o of Object.values(T)) for (const [k, v] of Object.entries(o)) if (k !== 'off') e[k] = Math.max(e[k] ?? -Infinity, v); return e; },
  lowest(T) { const e = {}, os = Object.values(T); for (const o of os) for (const k of Object.keys(o)) if (k !== 'off' && !(k in e)) e[k] = Math.min(...os.map((x) => x[k] ?? (k === 'pop' ? Infinity : 0))); return e; },
  bimodal(T) { const far = this.envelope(T).far; return Object.values(T).some((o) => o.far < far / 2); },
  judge(T, hash, off, hashed) {
    const known = hashed ? T[hash] : undefined;
    if (known) return { R: known, by: 'its outcome' };
    if (!hashed || !this.bimodal(T)) return { R: this.envelope(T), by: 'the envelope' };
    const near = typeof off === 'number' ? Object.entries(T).find(([, o]) => o.off > 0 && Math.abs(off - o.off) <= this.OFF_TOL * o.off) : null;
    if (near) return { R: near[1], by: `the mode of ${near[0]} (off ${off} within ${this.OFF_TOL * 100} % of ${near[1].off})` };
    return { R: this.lowest(T), by: 'the lower mode' };
  },
})
