// Male surface: mirror the clean right half of the Z-Anatomy regions, keep only the outer shell, close the seams. Cached to skin.json
import {io,S,R,mf,geo} from './lib.mjs';import {Grid} from './fit.mjs';import fs from 'fs';
const nm={};for(const s of mf.structures)if(s.system=='regions'&&s.meshes)for(const m of s.meshes)nm[m]=s.id;
const reg=(await io.read(R+'standard/regions/root.glb')).getRoot().listNodes().find(n=>n.getMesh());
const h=geo(reg,'_ID',e=>e[0]>5&&/_r$/.test(nm[e[0]]));
const P=h.P,I=[...h.I],n0=P.length;for(let i=0;i<n0;i++)P.push([-P[i][0],P[i][1],P[i][2]]);for(let i=0;i<h.I.length;i+=3)I.push(h.I[i]+n0,h.I[i+2]+n0,h.I[i+1]+n0);
const v=.002,o=[-.36,-.02,-.12],D=[362,900,170],vx=new Uint8Array(D[0]*D[1]*D[2]),id=p=>{const [x,y,z]=p.map((c,k)=>Math.floor((c-o[k])/v));return x<0||y<0||z<0||x>=D[0]||y>=D[1]||z>=D[2]?-1:x+D[0]*(y+D[1]*z)};
for(let i=0;i<I.length;i+=3){const [a,b,c]=[P[I[i]],P[I[i+1]],P[I[i+2]]],L=Math.max(Math.hypot(...a.map((x,k)=>x-b[k])),Math.hypot(...a.map((x,k)=>x-c[k])),Math.hypot(...b.map((x,k)=>x-c[k]))),n=Math.ceil(L/v*1.5)+1;for(let s=0;s<=n;s++)for(let t=0;t<=n-s;t++){const u=s/n,w=t/n,q=id([0,1,2].map(k=>a[k]*(1-u-w)+b[k]*u+c[k]*w));if(q>=0)vx[q]=1}}
// plug the eye openings, located from the eyelashes
const la=geo(reg,'_ID',e=>e[0]==1).P,lo=[0,1,2].map(k=>Math.min(...la.map(p=>p[k]))),hi=[0,1,2].map(k=>Math.max(...la.map(p=>p[k])));console.log('eye',lo.map(x=>+x.toFixed(3)),hi.map(x=>+x.toFixed(3)));
for(const s of[1,-1])for(let x=lo[0]-.004;x<=hi[0]+.004;x+=v/2)for(let y=lo[1]-.006;y<=hi[1]+.004;y+=v/2)for(let z=lo[2]-.012;z<=hi[2]-.012;z+=v/2){const q=id([x*s,y,z]);if(q>=0)vx[q]=1}
const dx=D[0],dy=D[0]*D[1];
let shell=vx.slice();for(let r=0;r<2;r++){const c=shell.slice();for(let q=dy;q<c.length-dy;q++)if(c[q])shell[q-1]=shell[q+1]=shell[q-dx]=shell[q+dx]=shell[q-dy]=shell[q+dy]=1}
const st=new Int32Array(vx.length);let sp=0;st[sp++]=0;shell[0]=2;while(sp){const q=st[--sp],x=q%dx,y=Math.floor(q/dx)%D[1],z=Math.floor(q/dy);if(x>0&&!shell[q-1]){shell[q-1]=2;st[sp++]=q-1}if(x<dx-1&&!shell[q+1]){shell[q+1]=2;st[sp++]=q+1}if(y>0&&!shell[q-dx]){shell[q-dx]=2;st[sp++]=q-dx}if(y<D[1]-1&&!shell[q+dx]){shell[q+dx]=2;st[sp++]=q+dx}if(z>0&&!shell[q-dy]){shell[q-dy]=2;st[sp++]=q-dy}if(z<D[2]-1&&!shell[q+dy]){shell[q+dy]=2;st[sp++]=q+dy}}
let inside=0;for(const c of shell)if(!c)inside++;console.log('inside litres',(inside*v**3*1000).toFixed(1));
let out=new Uint8Array(vx.length);for(let q=0;q<out.length;q++)out[q]=shell[q]==2?1:0;for(let r=0;r<3;r++){const c=out.slice();for(let q=dy;q<c.length-dy;q++)if(c[q])for(const d of[1,-1,dx,-dx,dy,-dy])if(!vx[q+d])out[q+d]=1}
let J=[];for(let i=0;i<I.length;i+=3){const [a,b,c]=[P[I[i]],P[I[i+1]],P[I[i+2]]],u=b.map((x,k)=>x-a[k]),w=c.map((x,k)=>x-a[k]);let n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];const l=Math.hypot(...n)||1;let ok=false;for(const pt of[[1/3,1/3],[.1,.1],[.8,.1],[.1,.8]]){const m=[0,1,2].map(k=>a[k]+u[k]*pt[0]+w[k]*pt[1]);for(const d of[.0022,.0035,.005,.007]){const q=id(m.map((x,k)=>x+n[k]/l*d));if(q>=0&&out[q])ok=true}}if(ok)J.push(I[i],I[i+1],I[i+2])}
// compact
const mp=new Map(),Q=[];J=J.map(i=>{if(!mp.has(i)){mp.set(i,Q.length);Q.push(P[i])}return mp.get(i)});
const edges=new Map();for(let i=0;i<J.length;i+=3)for(let k=0;k<3;k++){const a=J[i+k],b=J[i+(k+1)%3],e=a<b?a*1e6+b:b*1e6+a;edges.set(e,(edges.get(e)||0)+1)}
console.log('outer tris',J.length/3,'of',I.length/3);
fs.writeFileSync('skin.json',JSON.stringify({P:Q,I:J,all:{P,I},eye:[lo,hi]}));
