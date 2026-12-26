import {io,S,R,mf,geo,svit} from './lib.mjs';import {fit,bb,hull,Grid} from './fit.mjs';import {Document} from '@gltf-transform/core';import {EXTMeshoptCompression,KHRMeshQuantization} from '@gltf-transform/extensions';import {quantize,reorder,prune,dedup} from '@gltf-transform/functions';import {MeshoptEncoder,MeshoptSimplifier} from 'meshoptimizer';import fs from 'fs';
await MeshoptSimplifier.ready;const OUT=process.argv[2];
const load=async sx=>{const d=await io.read(S+`pk_open-anatomy-3d/package/models/anatomy-${sx}.glb`),o={};for(const n of d.getRoot().listNodes())if(n.getMesh())o[n.getName()]=geo(n);return o};
const M=await load('male'),F=await load('female');
// 1. finer organs from the per-part set (same coordinates as the male model)
const od=(await io.read(S+'pk_abussola-med-models/package/detail/organs-male.glb')).getRoot().listNodes().find(n=>n.getMesh());
const fine={stomach:[284],spleen:[286],gallbladder:[296,297,299,300,301],pancreas:[304],kidney_l:[306],kidney_r:[307],ureter_l:[308],ureter_r:[309],colon:[310,312,315,317],small_intestine:[318,319,320,321,323,324,326,327],appendix:[328],bladder:[329],trachea:[194],adrenal_l:[285],adrenal_r:[287]};
const FN={};for(const k in fine){const s=new Set(fine[k]);FN[k]=geo(od,'_PART',e=>s.has(e[0]))}
for(const k in fine){const src=k=='bladder'?null:F[k];if(src){const w=fit(M[k].P,src.P,{sigma:.012});console.log('female',k,(w.err*1e3).toFixed(1)+'mm',FN[k].I.length/3);F[k]={P:FN[k].P.map(w.f),I:FN[k].I}}M[k]=FN[k]}
// female bladder: base mesh includes the urethra; clip it by carrying the male bladder through the pelvis warp
{const w=fit(M.pelvis.P,F.pelvis.P,{sigma:.03});F.bladder={P:M.bladder.P.map(w.f),I:M.bladder.I}}
// 2. lung lobes from Z-Anatomy, fitted via the shared bronchial tree and rib cage
const inS=re=>async()=>{let P=[],I=[];for(const {n,set,c} of await svit(s=>re.test(s.id))){const ids=new Set(mf.structures.filter(s=>set.has(s.id)).flatMap(s=>s.meshes).map(m=>m));const g=geo(n,'_ID',e=>ids.has(e[0]));const o=P.length;P=P.concat(g.P);g.I.forEach(i=>I.push(i+o))}return{P,I}};
const br=await inS(/visceral\..*segmental_bronchus_of/)(),ribS=await inS(/^skeletal\.(.*_)?rib(_[ivx]+)?(_[lr]|$)/)();console.log('bronchi',br.P.length,'ribs',ribS.P.length,bb(ribS.P),bb(M.ribs_l.P));
const dstR=[...M.ribs_l.P,...M.ribs_r.P];const w1=fit(ribS.P,dstR,{sigma:.04,trim:.8});console.log('ribs fit',w1.err);
const ribsF=fit(dstR,[...F.ribs_l.P,...F.ribs_r.P],{sigma:.04,trim:.9});console.log('ribs M→F',ribsF.err);
const lobes={lung_l_upper:/superior_lobe_of_left_lung$/,lung_l_lower:/inferior_lobe_of_left_lung$/,lung_r_upper:/superior_lobe_of_right_lung$/,lung_r_middle:/middle_lobe_of_right_lung$/,lung_r_lower:/inferior_lobe_of_right_lung$/};
for(const sx of[M,F]){sx.airways_l=sx.lung_l;sx.airways_r=sx.lung_r;delete sx.lung_l;delete sx.lung_r}for(const k of['airways_l','airways_r','bronchi'])F[k]={P:M[k].P.map(ribsF.f),I:M[k].I};
for(const k in lobes){const g=await inS(lobes[k])();M[k]={P:g.P.map(w1.f),I:g.I};F[k]={P:M[k].P.map(ribsF.f),I:g.I};console.log(k,g.I.length/3,bb(M[k].P).flat().map(v=>v.toFixed(3)).join())}
// 3. male skin and hair from Z-Anatomy: mirror the clean right half
const reg=(await io.read(R+'standard/regions/root.glb')).getRoot().listNodes().find(n=>n.getMesh());
function name(i){return mf.structures.find(s=>s.meshes?.includes(i))?.id||''}
{const sk=JSON.parse(fs.readFileSync('skin.json'));
 // body and head fitted separately so facial detail stays undistorted
 const wb=fit(sk.P,M.skin.P,{n:4000,sigma:.05,trim:.85,cell:.02}),wh=fit(sk.P.filter(p=>p[1]>1.47),M.skin.P.filter(p=>p[1]>1.455),{sigma:.12,trim:.8,cell:.02});
 const w={err:wb.err,f:p=>{const a=wb.f(p),t=Math.min(1,Math.max(0,(p[1]-1.46)/.07)),k=t*t*(3-2*t);if(!k)return a;const b=wh.f(p);return a.map((v,i)=>v+(b[i]-v)*k)}};console.log('male skin fit',wb.err,wh.err);const base=M.skin;
 const hs=geo(reg,'_ID',e=>e[0]==4),bs=geo(reg,'_ID',e=>e[0]==3);for(const g of[bs]){const n=g.P.length;for(let i=0;i<n;i++)g.P.push([-g.P[i][0],g.P[i][1],g.P[i][2]]);const q=[...g.I];for(let i=0;i<q.length;i+=3)g.I.push(q[i]+n,q[i+2]+n,q[i+1]+n)}
 M.base=base;M.skin={P:sk.P.map(w.f),I:sk.I};M.skinAll={P:sk.all.P.map(w.f),I:sk.all.I};M.hair={P:hs.P.map(w.f),I:hs.I};M.brows={P:bs.P.map(w.f),I:bs.I};
 const head=(P,y)=>P.filter(p=>p[1]>y);const hF=fit(head(M.skin.P,1.5),head(F.skin.P,1.41),{sigma:.03,cell:.02,trim:.85});console.log('head M→F',hF.err);F.hair={P:M.hair.P.map(hF.f),I:M.hair.I};F.brows={P:M.brows.P.map(hF.f),I:M.brows.I}}
fs.writeFileSync('stage1.json',JSON.stringify({M,F}));
