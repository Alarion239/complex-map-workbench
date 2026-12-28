// pane coverage by |w1| band: a polar mesh of w (|w| 1e-3..1e12), each quad's image under H_s rasterised onto the pane
// grid (quads whose image is wider than MAXD pane units are dropped: they straddle a cut or a pole)
const L=require('./lib.js'); const {C,abs,chi,f,cands,fin}=L;
const q=C(0.001275,2.122213);
const CANDS={ zoom:(s)=>cands.zoom(s), line:(s)=>cands.line(s), harm:(s)=>cands.harm(s,q), damp:(s)=>cands.damp(s,1), sph:(s)=>cands.sph(s,1) };
const only=process.argv[2]?process.argv[2].split(','):Object.keys(CANDS);
const NR=+process.env.NR||1000, NA=+process.env.NA||1000, MAXD=+process.env.MAXD||0.25;
// the pane window: the glide pane as the page sets it on the desk (1200 x 800): 872 x 564 css px, s 230.357, centre -0.10419i (spike4192_cmd.js); WIN=assumed for the earlier 380 px window
const [X0,X1,Y0,Y1,NX,NY]=process.env.WIN==="assumed"?[-1.58,1.58,-1.05,1.05,158,105]:[-1.8928,1.8928,-1.3284,1.1200,189,122];
const rr=[]; for(let i=0;i<=NR;i++) rr.push(Math.pow(10,-3+15*i/NR));
const W=[], FW=[];
for(let i=0;i<=NR;i++) for(let j=0;j<NA;j++){ const a=2*Math.PI*(j+0.5*(i%2))/NA; const w=C(rr[i]*Math.cos(a),rr[i]*Math.sin(a)); W.push(w); FW.push(f(w)); }
const idx=(i,j)=>i*NA+((j%NA)+NA)%NA;
const BANDS=[10,100,1000,Infinity];
const bandOf=(r)=>BANDS.findIndex(b=>r<b);
function tri(a,b,c,grid){ // fill cells whose centres are inside triangle abc
  const xs=[a.re,b.re,c.re], ys=[a.im,b.im,c.im];
  const i0=Math.max(0,Math.floor((Math.min(...xs)-X0)/(X1-X0)*NX)), i1=Math.min(NX-1,Math.floor((Math.max(...xs)-X0)/(X1-X0)*NX));
  const j0=Math.max(0,Math.floor((Math.min(...ys)-Y0)/(Y1-Y0)*NY)), j1=Math.min(NY-1,Math.floor((Math.max(...ys)-Y0)/(Y1-Y0)*NY));
  if(i0>i1||j0>j1) return;
  const ar=(b.re-a.re)*(c.im-a.im)-(b.im-a.im)*(c.re-a.re); if(ar===0) return;
  for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++){ const x=X0+(i+0.5)*(X1-X0)/NX, y=Y0+(j+0.5)*(Y1-Y0)/NY;
    const d1=((b.re-a.re)*(y-a.im)-(b.im-a.im)*(x-a.re))/ar, d2=((c.re-b.re)*(y-b.im)-(c.im-b.im)*(x-b.re))/ar, d3=((a.re-c.re)*(y-c.im)-(a.im-c.im)*(x-c.re))/ar;
    if(d1>=0&&d2>=0&&d3>=0) grid[j*NX+i]=1; }
}
function coverage(Y){ const g=BANDS.map(()=>new Uint8Array(NX*NY));
  for(let i=0;i<NR;i++) for(let j=0;j<NA;j++){ const p=[idx(i,j),idx(i,j+1),idx(i+1,j+1),idx(i+1,j)].map(k=>Y[k]);
    if(!p.every(fin)) continue; let d=0; for(let a=0;a<4;a++) for(let b=a+1;b<4;b++) d=Math.max(d,abs(L.sub(p[a],p[b]))); if(d>MAXD) continue;
    const xs=p.map(v=>v.re), ys=p.map(v=>v.im); if(Math.max(...xs)<X0||Math.min(...xs)>X1||Math.max(...ys)<Y0||Math.min(...ys)>Y1) continue;
    const g0=g[bandOf(rr[i])]; tri(p[0],p[1],p[2],g0); tri(p[0],p[2],p[3],g0); }
  return g; }
const share=(a)=>a.reduce((x,y)=>x+y,0)/(NX*NY);
const union=(gs)=>{const u=new Uint8Array(NX*NY); for(const g of gs) for(let k=0;k<u.length;k++) u[k]|=g[k]; return u;};
const diff=(a,b)=>{let n=0; for(let k=0;k<a.length;k++) if(a[k]!==b[k]) n++; return n/a.length;};
const US=[0.05,0.15,0.3,0.33,1/3-1e-4];
const fEnd=coverage(FW), farEnd=union(fEnd.slice(1));
console.log('f (u=1/3)', JSON.stringify({cover:+share(union(fEnd)).toFixed(3), bands:fEnd.map(g=>+share(g).toFixed(3))}));
for(const name of only){ const o={};
  for(const u of [...US, 0.98/3, 0.99/3]){ const s=3*u, H=CANDS[name](s); const Y=W.map((w,k)=> H(w));
    const g=coverage(Y); let sup=0; for(let k=0;k<W.length;k+=3) sup=Math.max(sup,chi(Y[k],FW[k]));
    o[u.toFixed(4)]={cover:+share(union(g)).toFixed(3), bands:g.map(x=>+share(x).toFixed(3)), farVsEnd:+diff(union(g.slice(1)),farEnd).toFixed(3), supChi:+sup.toFixed(4)}; }
  console.log(name, JSON.stringify(o)); }
