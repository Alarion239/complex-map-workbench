const L=require('./lib.js'); const {C,sub,abs,f,inv,mul}=L;
const df=(w)=>{const h=1e-6; return L.sc(sub(f(L.add(w,C(h,0))),f(L.add(w,C(-h,0)))),1/(2*h));};
const found=[];
for(let x=-4;x<=4;x+=0.5) for(let y=-4;y<=4;y+=0.5){ let w=C(x,y); for(let k=0;k<60;k++){ const g=sub(f(w),w); const d=sub(df(w),C(1,0)); const st=mul(g,inv(d)); w=sub(w,st); if(!L.fin(w)) break; if(abs(st)<1e-13) break;} if(L.fin(w)&&abs(sub(f(w),w))<1e-10 && !found.some(q=>abs(sub(q,w))<1e-6)) found.push(w); }
for(const q of found) console.log(q.re.toFixed(6), q.im.toFixed(6), 'lambda', JSON.stringify(df(q)), '|q|', abs(q).toFixed(4));
