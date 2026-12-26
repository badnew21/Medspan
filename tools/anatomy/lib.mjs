import {NodeIO,Document} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {MeshoptDecoder,MeshoptEncoder} from 'meshoptimizer';import fs from 'fs';
await MeshoptDecoder.ready;await MeshoptEncoder.ready;
export const S=(process.env.ANATOMY_SRC||'./sources').replace(/\/*$/,'/'),R=S+'pk_svitylo-3d-anatomy-data/package/releases/1.2.0/';
export const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
export const mf=JSON.parse(fs.readFileSync(R+'manifest.json'));
export function geo(nd,tag,keep){const p=nd.getMesh().listPrimitives()[0],a=p.getAttribute('POSITION'),m=nd.getWorldMatrix(),t=tag&&p.getAttribute(tag),ix=p.getIndices();const map=new Map(),P=[],I=[];
 for(let i=0;i<ix.getCount();i+=3){const f=[ix.getScalar(i),ix.getScalar(i+1),ix.getScalar(i+2)];if(keep&&!keep(t.getElement(f[0],[])))continue;const g=f.map(v=>{const e=a.getElement(v,[]);const w=[0,1,2].map(k=>m[k]*e[0]+m[4+k]*e[1]+m[8+k]*e[2]+m[12+k]);const key=w.map(x=>Math.round(x*2e4)).join();let q=map.get(key);if(q===undefined){q=P.length;P.push(w);map.set(key,q)}return q});if(g[0]!=g[1]&&g[1]!=g[2]&&g[0]!=g[2])I.push(...g)}return{P,I}}
export async function svit(ids){const byChunk=new Map();for(const s of mf.structures)if(ids(s)&&s.meshes)for(const m of s.meshes){const c=mf.chunks.find(c=>m>=c.meshStart&&m<c.meshStart+c.meshCount);if(!byChunk.has(c))byChunk.set(c,new Set());byChunk.get(c).add(s.id)}
 const out=[];for(const [c,set] of byChunk){const d=await io.read(R+c.files.standard.path);for(const n of d.getRoot().listNodes())if(n.getMesh()){out.push({n,set,c})}}return out}
