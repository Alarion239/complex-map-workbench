// The steps the steps view's seed check looks at (#3478): a glide's plan whose every NEWT op with neither seeds nor every
// root (Inverse.newtUnseeded) walks a step whose id is one of a set (Inverse.newtFamily), each op's step read through
// Inverse.newtStepOf (a recognised formula's sub-step, the op's sub). With the set {gamma}:
// - Γ's glide, its NEWT op walking Γ: in;
// - Γ(z) + 1 at t = 0.25, its NEWT op walking its sub-step Γ (sub 0): in;
// - tan(z)/z, its NEWT op walking the formula: out;
// - Γ's NEWT op beside tan(z)/z's: out (every such op must walk Γ, not one of them);
// - Γ's NEWT op beside a polynomial's (z^5 - 2z + 1, its NEWT op with every root, deg): in (a seeded op is no such op);
// - a Möbius map's plan, with no such op: out.
// Run: node test/t_newt_family.js
const ctx = require('./lib/gl_vm').loadGL();
const { Funcs, Inverse } = ctx;
let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, typeof info === 'string' ? info : JSON.stringify(info)); } };
const St = (type, params = {}) => ({ type, params: Object.assign(Funcs.defaults(type), params), on: true });
const G = new Set(['gamma']);
// (a step's build and its homotopy's ops at t; an op's step id as the check reads it)
const of = (st, t) => {
  const b = Funcs.build(st);
  return { b, ops: Inverse.homOps(b, t).ops || [] };
};
const idIn = (q) => (o) => {
  const s = Inverse.newtStepOf(q.b, o);
  return s && s.def ? s.def.id : null;
};
const kinds = (ops) => ops.map((o) => o.kind + (o.sub != null ? `@${o.sub}` : ''));
const g = of(St('gamma'), 0.5), gp = of(St('custom', { expr: 'gamma(z)+1', cut: 180 }), 0.25);
const tz = of(St('custom', { expr: 'tan(z)/z', cut: 180 }), 0.5), mob = of(St('mobius'), 0.5);
const poly = of(St('custom', { expr: 'z^5-2z+1', cut: 180 }), 0.5);
const withPoly = g.ops.concat(poly.ops), withPolyId = (o) => (g.ops.includes(o) ? idIn(g) : idIn(poly))(o);
const both = g.ops.concat(tz.ops), bothId = (o) => (g.ops.includes(o) ? idIn(g) : idIn(tz))(o);
check('Γ\'s glide, its NEWT op walking Γ, is in', Inverse.newtFamily(g.ops, idIn(g), G), kinds(g.ops));
check('Γ(z) + 1 at t = 0.25, its NEWT op walking its sub-step Γ, is in', gp.ops.some((o) => o.sub === 0) && Inverse.newtFamily(gp.ops, idIn(gp), G), kinds(gp.ops));
check('tan(z)/z, its NEWT op walking the formula, is out', tz.ops.some(Inverse.newtUnseeded) && !Inverse.newtFamily(tz.ops, idIn(tz), G), kinds(tz.ops));
check('Γ\'s NEWT op beside tan(z)/z\'s is out (every such op must walk Γ)', !Inverse.newtFamily(both, bothId, G), kinds(both));
check('Γ\'s NEWT op beside a polynomial\'s seeded one (deg) is in', poly.ops.some((o) => o.kind === 'NEWT' && o.p.deg) && Inverse.newtFamily(withPoly, withPolyId, G), kinds(withPoly));
check('a Möbius map\'s plan, with no such op, is out', !mob.ops.some(Inverse.newtUnseeded) && !Inverse.newtFamily(mob.ops, idIn(mob), G), kinds(mob.ops));
console.log(`t_newt_family: ${n - bad}/${n} passed`);
process.exit(bad ? 1 : 0);
