const R='/home/user/wt-4192/src/';
global.CX = require(R+'cx.js'); global.Expr = require(R+'parse.js'); global.Funcs = require(R+'funcs.js');
const { SEASONG } = require(R+'seasong.js');
const C=(re,im)=>({re,im});
const build = (step) => Funcs.build({ type: step.type, params: Object.assign(Funcs.defaults(step.type), step.params), on: true });
const s1=build(SEASONG.steps[0]), s2=build(SEASONG.steps[1]);
const part=s2.rec.built[0];
const f=part.f;
const add=(a,b)=>C(a.re+b.re,a.im+b.im), sub=(a,b)=>C(a.re-b.re,a.im-b.im), mul=(a,b)=>C(a.re*b.re-a.im*b.im,a.re*b.im+a.im*b.re), sc=(a,k)=>C(a.re*k,a.im*k);
const inv=(a)=>{const d=a.re*a.re+a.im*a.im;return C(a.re/d,-a.im/d);}, abs=(a)=>Math.hypot(a.re,a.im);
const fin=(a)=>Number.isFinite(a.re)&&Number.isFinite(a.im);
// chordal distance on the Riemann sphere (diameter 1 normalisation: max 1)
function chi(a,b){ const fa=fin(a), fb=fin(b); if(!fa&&!fb) return 0; if(!fa) return 1/Math.sqrt(1+abs(b)**2); if(!fb) return 1/Math.sqrt(1+abs(a)**2);
  return abs(sub(a,b))/Math.sqrt((1+abs(a)**2)*(1+abs(b)**2)); }
const cands = {
  zoom: (s)=>part.hom(s),
  line: (s)=>(w)=> s>=1? f(w) : add(sc(w,1-s), sc(f(w),s)),
  harm: (s,q)=>(w)=>{ if(s<=0) return w; const fw=f(w); if(s>=1) return fw; return add(q, inv(add(sc(inv(sub(w,q)),1-s), sc(inv(sub(fw,q)),s)))); },
  damp: (s,rho=1)=>(w)=>{ if(s<=0) return w; const fw=f(w); if(s>=1) return fw; const a=Math.sqrt(1+(w.re*w.re+w.im*w.im)/(rho*rho)); const b=s*a/(1-s+s*a); return add(w, sc(sub(fw,w),b)); },
  sph: (s,rho=1)=>(w)=>{ if(s<=0) return w; const fw=f(w); if(s>=1) return fw; const F=(v)=>sc(v,1/Math.sqrt(rho*rho+v.re*v.re+v.im*v.im)); const v=add(sc(F(w),1-s),sc(F(fw),s)); const r2=v.re*v.re+v.im*v.im; return sc(v,rho/Math.sqrt(Math.max(1e-300,1-r2))); },
};
module.exports={C,add,sub,mul,sc,inv,abs,fin,chi,f,part,s1,s2,cands,SEASONG};
