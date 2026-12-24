// İnme uyarısı kuralını kayıtlı seferlerde dener: kaç dakika önce geldi, kaçında geç kaldı?  node test/uyari.mjs
import fs from 'node:fs'; import { Yol, zaman, varis, sonHiz } from '../uygulama/js/hesap.js';
const K='', v=JSON.parse(fs.readFileSync(K+'uygulama/veri.json')), M=JSON.parse(fs.readFileSync(K+'uygulama/model.json')), Y={}; for(const h in v.hat) for(const y in v.hat[h].yon) Y[h+'-'+y]=new Yol(h,y,v.hat[h].yon[y]);
const S=[]; for(const g of fs.readdirSync(K+'veri')) for(const f of fs.readdirSync(K+'veri/'+g).filter(f=>f.startsWith('konum'))) for(const l of fs.readFileSync(K+`veri/${g}/${f}`,'utf8').trim().split('\n').slice(1)){const [t,h,o,y,e,b,c]=l.split(','); if(c==='0') S.push({t:Date.parse(t.replace(' ','T')+'+03:00'),h,o,y:y==='1'?1:2,e:+e,b:+b});}
S.sort((a,b)=>a.t-b.t); const G={}; for(const s of S)(G[s.h+'|'+s.o+'|'+s.y]??=[]).push(s);
const T=[]; for(const k in G){const y=Y[G[k][0].h+'-'+G[k][0].y]; let p=[],on=null; const bit=()=>{if(p.length>=8)T.push({y,p});p=[];}; for(const x of G[k]){const s=y.yer(x.e,x.b,on); if(s===null)continue; if(p.length&&(s<p.at(-1).s-400||x.t-p.at(-1).t>600e3))bit(); p.push({t:x.t,s}); on=s;} bit();}
function dene(kural, hedefler){ const L=[],gec=[]; for(const {y,p} of T) for(const H of hedefler(y,p)){ const i1=p.findIndex(q=>q.s>=H); if(i1<1)continue; const a=p[i1-1],b=p[i1],ger=a.t+(H-a.s)/(b.s-a.s)*(b.t-a.t), bas=p.find(q=>q.s>300); if(!bas||H-bas.s<3000)continue;
    let n=0,ok=0,cur=null,iz=[],uy=null; for(let t=bas.t;t<ger+6e5;t+=1e4){ if(t-ok>=2e4){ok=t; while(n+1<p.length&&p[n+1].t<=t)n++; const q=p[n]; if(!cur||q.s>cur.s+12){cur={t,s:q.s};iz.push([t,q.s]);while(iz.length>2&&t-iz[0][0]>42e4)iz.shift();}}
      const r=varis(M,y,cur.t,cur.s,H,sonHiz(M,y,iz)),g=Math.min(90,(t-cur.t)/1000),d=x=>Math.max(0,x-g)/60,tb=M.tablo[y.hat+'-'+y.yon],sim=cur.s<150?cur.s:cur.s+Math.min(80,(t-cur.t)/1000)/tb[Math.min(tb.length-1,Math.floor(cur.s/M.parca))];
      if(cur.s>=150&&kural({eu:Math.max(0,r.en-Math.min(360,(t-cur.t)/1000))/60,ou:Math.max(0,r.orta-Math.min(360,(t-cur.t)/1000))/60,en:d(r.en),orta:d(r.orta),gec:d(r.gec),kalan:H-sim,yas:(t-cur.t)/1000})){uy=t;break;} }
    const o=uy===null?-9:(ger-uy)/6e4; L.push(o); if(o<0.5)gec.push([y.hat+'-'+y.yon,Math.round(H),o.toFixed(1),'ara '+Math.round((b.t-a.t)/1000)+' sn, '+Math.round(b.s-a.s)+' m']); }
  L.sort((a,b)=>a-b); const q=z=>L[Math.floor(z*(L.length-1))].toFixed(1); return {n:L.length,gec:L.filter(x=>x<0).length,'<0.5':L.filter(x=>x<.5).length,'%5':q(.05),'%10':q(.1),orta:q(.5),'%90':q(.9),ornek:gec.slice(0,12)}; }
const son=(y,p)=>[p.at(-1).s-1000], cok=(y,p)=>y.durak.map(d=>d[2]).filter((s,i)=>i%4===2&&s>p[0].s+3500&&s<p.at(-1).s-60);
const A={ 'şimdiki':r=>r.orta<=2.2||r.kalan<=400 };
for(const x of [2,2.5,3,3.5]) A['ou<='+x]=r=>r.ou<=x||r.kalan<=500;
for(const x of [1,1.5,2,2.5]) A['eu<='+x]=r=>r.eu<=x||r.kalan<=500;
for(const [x,z] of [[2.5,1.2],[2.5,1.5],[3,1.5],[3,2]]) A['ou<='+x+' | eu<='+z]=r=>r.ou<=x||r.eu<=z||r.kalan<=500;
console.log('sefer',T.length); for(const [ad,h] of [['son-1000',son],['duraklar',cok]]) for(const k in A){const r=dene(A[k],h); console.log(ad.padEnd(9),k.padEnd(34),JSON.stringify({...r,ornek:undefined}));}
console.log(dene(A['ou<=2.5 | eu<=1.5'],cok).ornek.join('\n'));
// Konumlar ne sıklıkta yenileniyor
const ar=[],me=[]; for(const {p} of T) for(let i=1;i<p.length;i++){ar.push((p[i].t-p[i-1].t)/1000);me.push(p[i].s-p[i-1].s);} ar.sort((a,b)=>a-b); me.sort((a,b)=>a-b); console.log('iki yer arası sn: ortanca',ar[ar.length>>1],'%90',ar[Math.floor(ar.length*.9)],'%98',ar[Math.floor(ar.length*.98)],' metre: ortanca',Math.round(me[me.length>>1]),'%90',Math.round(me[Math.floor(me.length*.9)]),'%98',Math.round(me[Math.floor(me.length*.98)]));
