// affine ICP + smooth residual warp between two point sets describing the same shape
export const bb=P=>{const a=[1e9,1e9,1e9],b=[-1e9,-1e9,-1e9];for(const p of P)for(let k=0;k<3;k++){a[k]=Math.min(a[k],p[k]);b[k]=Math.max(b[k],p[k])}return[a,b]};
export class Grid{constructor(P,c=.012){this.P=P;this.c=c;this.m=new Map();P.forEach((p,i)=>{const k=this.k(p);let a=this.m.get(k);a||this.m.set(k,a=[]);a.push(i)})}
 k(p){return Math.floor(p[0]/this.c)+','+Math.floor(p[1]/this.c)+','+Math.floor(p[2]/this.c)}
 near(q,maxR=8){const c=this.c,[x,y,z]=q.map(v=>Math.floor(v/c));let best=-1,bd=1e9;for(let r=0;r<=maxR;r++){for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)for(let k=-r;k<=r;k++){if(Math.max(Math.abs(i),Math.abs(j),Math.abs(k))!=r)continue;const a=this.m.get((x+i)+','+(y+j)+','+(z+k));if(a)for(const n of a){const p=this.P[n],d=(p[0]-q[0])**2+(p[1]-q[1])**2+(p[2]-q[2])**2;if(d<bd){bd=d;best=n}}}if(best>=0&&bd<=(r*c)**2)break}return[best,Math.sqrt(bd)]}}
function solve(A,B){const n=4;const M=A.map((r,i)=>[...r,...B[i]]);for(let i=0;i<n;i++){let p=i;for(let r=i;r<n;r++)if(Math.abs(M[r][i])>Math.abs(M[p][i]))p=r;[M[i],M[p]]=[M[p],M[i]];for(let r=0;r<n;r++)if(r!=i){const f=M[r][i]/M[i][i];for(let c=i;c<M[0].length;c++)M[r][c]-=f*M[i][c]}}return M.map((r,i)=>r.slice(n).map(v=>v/r[i]))}
const samp=(P,n)=>{const s=Math.max(1,P.length/n),o=[];for(let i=0;i<P.length;i+=s)o.push(P[Math.floor(i)]);return o};
export function fit(src,dst,{n=1500,it=40,sigma=.02,cell=.012,trim=.9,bbox=true,resid=true}={}){
 const [a0,a1]=bb(src),[b0,b1]=bb(dst);let T=[[1,0,0],[0,1,0],[0,0,1],[0,0,0]];if(bbox)for(let k=0;k<3;k++){T[k][k]=(b1[k]-b0[k])/(a1[k]-a0[k]);T[3][k]=b0[k]-a0[k]*T[k][k]}
 const ap=p=>[0,1,2].map(k=>p[0]*T[0][k]+p[1]*T[1][k]+p[2]*T[2][k]+T[3][k]);const G=new Grid(dst,cell),s=samp(src,n),sg=samp(dst,n);let err;
 for(let t=0;t<it;t++){const Q=s.map(ap);let pr=s.map((p,i)=>{const [j,d]=G.near(Q[i]);return[p,dst[j],d]}).filter(x=>x[1]);const H=new Grid(Q,cell*2);sg.forEach(q=>{const [j,d]=H.near(q);if(j>=0)pr.push([s[j],q,d])});pr.sort((x,y)=>x[2]-y[2]);pr=pr.slice(0,Math.floor(pr.length*trim));err=pr.reduce((e,x)=>e+x[2],0)/pr.length;
  const A=[0,1,2,3].map(()=>[0,0,0,0]),B=[0,1,2,3].map(()=>[0,0,0]);for(const [p,q] of pr){const h=[...p,1];for(let i=0;i<4;i++){for(let j=0;j<4;j++)A[i][j]+=h[i]*h[j];for(let k=0;k<3;k++)B[i][k]+=h[i]*q[k]}}for(let i=0;i<3;i++)A[i][i]+=1e-9;T=solve(A,B)}
 if(!resid)return{f:ap,err};
 const Q=s.map(ap),R=Q.map(q=>{const [j,d]=G.near(q);return d<.03&&j>=0?dst[j].map((v,k)=>v-q[k]):null});const pts=Q.filter((_,i)=>R[i]),rs=R.filter(Boolean),s2=2*sigma*sigma;
 return{err,f:p=>{const q=ap(p);let w=1e-3,o=[0,0,0];for(let i=0;i<pts.length;i++){const d=(pts[i][0]-q[0])**2+(pts[i][1]-q[1])**2+(pts[i][2]-q[2])**2;if(d>9*sigma*sigma)continue;const e=Math.exp(-d/s2);w+=e;for(let k=0;k<3;k++)o[k]+=e*rs[i][k]}return q.map((v,k)=>v+o[k]/w)}}}
export function hull(P){P=[...P].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);const h=q=>{const s=[];for(const p of q){while(s.length>1&&cr(s.at(-2),s.at(-1),p)<=0)s.pop();s.push(p)}s.pop();return s};return[...h(P),...h([...P].reverse())]}
