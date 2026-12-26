import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {buildRoom} from './room.js';
import {REGIONS, ORGANS, baseName, region} from './body.js';

const V = (x, y, z) => new T.Vector3(x, y, z), ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const CLOTH = ['gown', 'blanket'], NS = 6, TILT = .34, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const DK = new T.Color('#3f6468');
const SPOT = {pain: 0, numb: 1, swell: 2, burn: 3, target: 4, rash: 5, bruise: 6, relief: 7, cut: 8};

export class Scene {
  constructor(canvas, tag) {
    this.canvas = canvas; this.tag = tag; this.models = {}; this.t = 0; this.pad = {r: 0, b: 0}; this.onPick = null;
    const r = this.r = new T.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'});
    r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.02; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
    const s = this.s = new T.Scene(); s.background = new T.Color('#c9dad7'); const pm = new T.PMREMGenerator(r); s.environment = pm.fromScene(new RoomEnvironment(), .04).texture; s.environmentIntensity = .42;
    const key = new T.DirectionalLight('#fff4e6', 2.3); key.position.set(-1.6, 3.4, 1.5); key.target.position.set(0, .9, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .012; Object.assign(key.shadow.camera, {left: -1.9, right: 1.9, top: 1.9, bottom: -1.9, near: .5, far: 7}); s.add(key, key.target);
    const fillL = new T.DirectionalLight('#cfe6ff', .7); fillL.position.set(2.4, 2, 1.2); s.add(fillL, new T.HemisphereLight('#ffffff', '#8fa8a4', .55));
    this.room = buildRoom(s);
    this.cam = new T.PerspectiveCamera(34, 1, .05, 30); this.ctl = new OrbitControls(this.cam, canvas); Object.assign(this.ctl, {enableDamping: true, dampingFactor: .08, minDistance: .35, maxDistance: 4.2, enablePan: true, maxPolarAngle: 1.62, rotateSpeed: .7}); this.ctl.addEventListener('start', () => this.tw = null);
    this.pose = new T.Group(); this.pose.position.set(0, .84, 0); this.pose.rotation.x = -Math.PI / 2 + TILT; s.add(this.pose);
    this.rollG = new T.Group(); this.pose.add(this.rollG); this.body = new T.Group(); this.rollG.add(this.body); this.fx = new T.Group(); this.body.add(this.fx);
    this.pose.add(this.room.top); this.roll = 0; this.rollTo = 0;
    this.U = {uT: {value: 0}, uSpot: {value: Array.from({length: NS}, () => new T.Vector4(0, -9, 0, .01))}, uType: {value: new Array(NS).fill(0)}, uK: {value: new Array(NS).fill(0)}, uBreath: {value: 0}, uChest: {value: V(0, 1.2, 0)}, uMouth: {value: V(0, 1.52, .1)}, uTalk: {value: 0}, uFever: {value: 0}, uScan: {value: -9}, uHead: {value: V(1, 1.44, 1.5)}};
    this.skinA = {value: 1}; this.initFx(); this.manual = {skin: 1, organs: true, bones: true, muscles: false, vessels: false, cloth: true}; this.free = false;
    this.ray = new T.Raycaster(); this.down = null;
    canvas.addEventListener('pointerdown', e => this.down = [e.clientX, e.clientY]);
    canvas.addEventListener('pointerup', e => { if (this.down && Math.hypot(e.clientX - this.down[0], e.clientY - this.down[1]) < 6) this.pick(e); this.down = null; });
    addEventListener('resize', () => this.size()); this.size(); this.clock = new T.Clock(); r.setAnimationLoop(() => this.frame());
    this.cam.position.set(-1.3, 2.05, 1.9); this.ctl.target.set(0, 1, -.3);
  }
  size(pad) { if (pad) this.pad = pad; const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; this.r.setSize(w, h, false); this.w = w; this.h = h; const fw = w - this.pad.r, fh = h - this.pad.b; this.cam.aspect = w / h; this.cam.fov = 34 * Math.min(1.9, Math.max(1, h / fh * (fw / fh < .9 ? .9 / Math.max(.45, fw / fh) : 1))); this.cam.setViewOffset(w, h, this.pad.r / 2, this.pad.b / 2, w, h); this.cam.updateProjectionMatrix(); }

  // ---------- loading ----------
  async load(sex, onProgress) {
    if (!this.models[sex]) {
      const res = await fetch(`assets/patient-${sex}.glb`); if (!res.ok) throw new Error(`Model not found (${res.status})`);
      const total = {male: 4.74e6, female: 4.78e6}[sex]; let got = 0; const parts = []; const rd = res.body.getReader();
      for (;;) { const {done, value} = await rd.read(); if (done) break; parts.push(value); got += value.length; onProgress?.(Math.min(.97, got / total)); }
      const buf = await new Blob(parts).arrayBuffer();
      const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(buf, ''); this.models[sex] = this.build(gltf.scene, sex); onProgress?.(1);
    }
    if (this.m !== this.models[sex]) { if (this.m) this.body.remove(this.m.g); this.m = this.models[sex]; this.body.add(this.m.g); this.seat(); }
    return this.m;
  }
  build(root, sex) {
    root.updateMatrixWorld(true); const g = new T.Group(), mesh = {}, list = []; root.traverse(o => { if (o.isMesh) list.push(o); });
    for (const o of list) {
      // un-quantise into body space (metres, feet at the origin, face toward +z)
      const p = o.geometry.attributes.position, n = o.geometry.attributes.normal, N = p.count, P = new Float32Array(N * 3), Q = new Float32Array(N * 3), v = new T.Vector3(), nm = new T.Matrix3().getNormalMatrix(o.matrixWorld);
      for (let i = 0; i < N; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).toArray(P, i * 3); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize().toArray(Q, i * 3); }
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(P, 3)); geo.setAttribute('normal', new T.BufferAttribute(Q, 3)); geo.setIndex(o.geometry.index); geo.computeBoundingBox(); geo.computeBoundingSphere(); o.geometry.dispose();
      const name = o.name, m = new T.Mesh(geo, this.material(name)); m.name = name; m.userData = {a: 1, ta: 1, hi: 0, thi: 0, base: m.material.color?.clone()}; const inf = ORGANS[baseName(name)]; m.userData.sys = inf ? inf[3] : name; m.renderOrder = name === 'skin' ? 20 : name === 'gown' || name === 'blanket' ? 22 : 1; if (['skin', 'gown', 'blanket', 'hair'].includes(name)) { m.castShadow = m.receiveShadow = true; }
      mesh[name] = m; g.add(m);
    }
    const M = {g, mesh, sex, spots: {}}; 
    // eyes that look at you
    M.eyes = ['l', 'r'].map(s => { const bb = mesh['eye_' + s].geometry.boundingBox, e = new T.Group(), sg = s === 'l' ? 1 : -1; e.position.set(sg * (sex === 'male' ? .0322 : .0302), sex === 'male' ? 1.5905 : (bb.min.y + bb.max.y) / 2, 0); e.userData.bb = bb; const ball = new T.Mesh(new T.SphereGeometry(.0122, 32, 24), new T.MeshPhysicalMaterial({map: eyeTex(), roughness: .12, clearcoat: 1})); ball.rotation.y = -Math.PI / 2; const piv = new T.Group(); piv.add(ball); e.add(piv); const lid = new T.Mesh(new T.SphereGeometry(.0128, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), mesh.skin.material.clone()); lid.material = new T.MeshStandardMaterial({roughness: .6}); lid.rotation.x = -.75; e.add(lid); e.userData.piv = piv; e.userData.lid = lid; g.add(e); return e; });
    const ray = new T.Raycaster(), probe = (o, d) => { ray.set(o, d); const h = ray.intersectObject(mesh.skin, false)[0]; return h; }; mesh.skin.material.side = T.DoubleSide;
    M.eyes.forEach(e => { const c = e.position, bb = e.userData.bb; const around = [[0, .014], [0, -.013], [.016, 0], [-.016, 0]].map(([a, b]) => probe(V(c.x + a, c.y + b, 1), V(0, 0, -1))?.point.z ?? bb.max.z); c.z = (around[0] + around[1]) / 2 - .0106;; });
    // region anchors projected on to the skin
    for (const k in REGIONS) { const R = REGIONS[k]; for (const sd of R.s ? ['l', 'r'] : ['']) { const b = new T.Box3(), a = mesh[R.a] ? [R.a] : R.s ? [`${R.a}_${sd}`] : [`${R.a}_l`, `${R.a}_r`]; a.forEach(n => mesh[n] && b.union(mesh[n].geometry.boundingBox)); const c = b.getCenter(V(0, 0, 0)), h = b.getSize(V(0, 0, 0)).multiplyScalar(.5), q = sd === 'r' ? -1 : 1, p = V(c.x + R.k[0] * h.x * q, c.y + R.k[1] * h.y, c.z + R.k[2] * h.z); if (R.o) p.add(V(...R.o)); const n = R.n || 'f', o = p.clone(), d = n === 'f' ? V(0, 0, -1) : n === 'b' ? V(0, 0, 1) : V(-q, 0, 0); if (n === 's') o.x = q; else o.z = n === 'f' ? 1 : -1; const hit = probe(o, d); M.spots[sd ? `${k}_${sd}` : k] = {p: hit ? hit.point : p, deep: c.clone(), n, q, r: R.r, d: R.d}; } }
    const lh = mesh.heart.geometry.boundingBox.getCenter(V(0, 0, 0)); const hs = probe(V(lh.x + .012, lh.y, 1), V(0, 0, -1)); M.spots.heart = {p: hs ? hs.point : lh, n: 'f', q: 1, r: .06, d: .9, deep: lh}; mesh.skin.material.side = T.FrontSide;
    mesh.skin.geometry.computeBoundingBox(); M.back = mesh.skin.geometry.boundingBox.min.z; M.H = mesh.skin.geometry.boundingBox.max.y;
    const mp = mesh.teeth.geometry.boundingBox; M.mouth = V(0, (mp.min.y + mp.max.y) / 2 - .002, M.spots.mouth.p.z);
    return M;
  }
  material(name) {
    const inf = ORGANS[baseName(name)], U = this.U;
    if (name === 'skin' || name === 'liner') { const m = new T.MeshPhysicalMaterial({color: '#c99a7a', roughness: .56, sheen: .25, sheenRoughness: .5, sheenColor: new T.Color('#ffb59a'), transparent: false, side: name === 'skin' ? T.FrontSide : T.FrontSide}); if (name === 'liner') m.polygonOffset = false; m.onBeforeCompile = s => { Object.assign(s.uniforms, U, {uA: this.skinA}); patch(s, true); }; m.customProgramCacheKey = () => 'skin'; return m; }
    if (CLOTH.includes(name)) { const m = new T.MeshStandardMaterial({color: name === 'gown' ? '#8fc4cf' : '#f1f3f2', roughness: .95, side: T.DoubleSide, transparent: true}); m.onBeforeCompile = s => { Object.assign(s.uniforms, U); patch(s, false, name === 'gown'); }; m.customProgramCacheKey = () => name; return m; }
    if (name === 'hair' || name === 'brows') return new T.MeshStandardMaterial({color: '#231813', roughness: .62, side: T.DoubleSide, transparent: true});
    return new T.MeshPhysicalMaterial({color: inf ? inf[4] : '#c88', roughness: inf?.[3] === 'bones' ? .7 : .42, clearcoat: inf?.[3] === 'organs' ? .35 : 0, clearcoatRoughness: .35, transparent: true, side: inf?.[3] === 'organs' ? T.DoubleSide : T.FrontSide});
  }
  seat() { const M = this.m, hip = M.H * .49; this.rollG.position.set(0, 0, 0); this.body.position.set(0, -hip, 0); this.lift = -M.back + .005; this.rollG.position.z = this.lift; this.room.top.position.set(0, .08, 0); this.room.pillow.position.set(0, M.H - hip - .085, .035); M.mesh.hair && (M.mesh.hair.material.color.set('#231813')); this.U.uChest.value.copy(M.spots.chest.deep).setZ(0); this.U.uMouth.value.copy(M.mouth); }
  look({skin, hair, vit, id}) { const M = this.m; M.mesh.skin.material.color.set(skin); M.mesh.liner?.material.color.set(skin); M.eyes.forEach(e => e.userData.lid.material.color.set(skin).multiplyScalar(.9)); M.mesh.hair.material.color.set(hair); M.mesh.brows.material.color.set(hair).multiplyScalar(.8); this.room.setVitals({...vit, st: id === 'ernesto'}); }

  // ---------- what the camera and the body show ----------
  home(instant) { this.free = false; this.clear(); this.fly(V(-1.32, 1.86, 1.5), V(.12, 1.16, -.5), instant); }
  front(instant) { this.free = false; this.clear(); const t = this.world(V(0, this.m.H * .855, .02)); this.fly(t.clone().add(V(-.42, .72, .55)), t, instant); }
  spot(id) { return this.m.spots[id] || this.m.spots[id + '_r'] || this.m.spots.abdomen; }
  world(p, roll = 0) { const v = p.clone(); v.add(this.body.position); v.applyAxisAngle(V(0, 1, 0), roll); v.z += this.lift + (roll ? .1 : 0); v.applyEuler(this.pose.rotation); return v.add(this.pose.position); }
  fly(pos, tgt, instant) { if (instant || still) { this.cam.position.copy(pos); this.ctl.target.copy(tgt); this.tw = null; this.ctl.update(); return; } this.tw = {t: 0, p0: this.cam.position.clone(), t0: this.ctl.target.clone(), p1: pos, t1: tgt}; }
  frameSpot(sp, wide, off = 0) {
    const back = sp.n === 'b'; this.rollTo = back ? 1.95 : 0; const d = sp.d * (wide ? 1.55 : 1.12), c = wide ? V(sp.p.x * .4, sp.p.y, sp.p.z * .5) : sp.p.clone(); 
    const dir = back ? V(-.12, -.34, -1) : sp.n === 's' ? V(sp.q * .95, -.35, .75) : V(sp.q * (Math.abs(sp.p.x) > .12 ? .25 : -.32), -.42, 1); dir.normalize().multiplyScalar(d);
    const tgt = this.world(c, this.rollTo), pos = this.world(c.clone().add(dir), this.rollTo); pos.y = Math.max(pos.y, .75); this.fly(pos, tgt);
  }
  clear() { const M = this.m; this.headT = 1; this.vis = null; this.target = null; this.U.uK.value.fill(0); this.spotOn = []; this.U.uFever.value = 0; this.emit = []; this.paths = []; this.tool = null; this.beatOn = this.breathOn = false; this.hold = false; this.weak = null; this.U.uScan.value = -9; this.track = false; this.label(null); this.rollTo = 0; if (!M) return; this.xray(1); for (const n in M.mesh) { const u = M.mesh[n].userData; u.thi = 0; u.ta = this.sysA(n, 1); } }
  xray(a) { this.skinT = a; }
  sysA(n, skin) { const s = this.m.mesh[n].userData.sys; if (n === 'skin') return 1; if (n === 'liner') return 1; if (CLOTH.includes(n)) return skin > .4 ? 1 : 0; if (n === 'hair' || n === 'brows') return skin > .6 ? 1 : .0; return skin > .97 ? 0 : 1; }
  // Show a phrase's visual. site/spread come from the current patient.
  show(v, ctx = {}) {
    this.clear(); const M = this.m; let id = v.at === 'site' ? ctx.site || v.r || 'abdomen' : v.r; if (!id) { this.front(); return null; }
    const R = region(id) || {}; let hi = v.hi || R.hi || []; if (v.at === 'site' && !v.hi) hi = (R.hi || []); if (v.at === 'site' && ctx.siteHi) hi = ctx.siteHi;
    if (v.x === 0) { this.front(); return id; }
    const side = R.side, match = n => hi.some(h => n === h || (n === h + '_l' || n === h + '_r') && (!side || !R.s || n.endsWith('_' + side) || v.hi)); 
    if (v.skin && !v.hi) hi = []; const fx = v.fx || (v.at === 'site' ? 'pain' : 'target'), skinOnly = v.skin && /^(head|eye|ear|nose|mouth|jaw|throat|nape|hand|wrist|elbow|forearm|knee|calf|shin|ankle|foot)/.test(id), sp0 = v.spot ? this.m.spots[v.spot] : this.spot(id), sp = v.front ? {...sp0, n: 'f'} : {...sp0}; if (v.front && sp0.n === 'b') sp.p = V(sp0.p.x, sp0.p.y, -sp0.p.z * .4 + .03);
    const covered = !/^(head|eye|ear|nose|mouth|jaw|throat|nape|hand|wrist|elbow|forearm)/.test(id); this.xray(skinOnly ? 1 : .2); this.vis = v;
    for (const n in M.mesh) { const u = M.mesh[n].userData, s = u.sys; if (n === 'skin') continue; if (n === 'liner') { u.ta = skinOnly ? 1 : 0; continue; } if (CLOTH.includes(n)) { u.ta = 0; if (n === 'blanket' && sp.p.y > M.H * .62 && sp.n !== 'b' && !v.wide) u.ta = 1; if (n === 'gown' && !covered) u.ta = 1; if (n === 'blanket' && !covered && sp.n !== 'b') u.ta = 1; if (n === 'gown' && skinOnly) u.ta = 1; continue; } if (n === 'hair' || n === 'brows') { u.ta = skinOnly || !/^(head|eye|mouth|nape|ear|jaw|nose)/.test(id) ? 1 : 0; continue; } if (skinOnly) { u.ta = 0; continue; } const on = match(n); u.thi = on ? 1 : 0; u.ta = on ? 1 : s === 'bones' ? (v.bones ? .75 : .13) : s === 'organs' ? (/^eye|breast|reproductive|vagina|pharynx|larynx|salivary/.test(n) ? 0 : .085) : 0; }
    this.headT = !skinOnly && /^(head|eye|ear|nose|mouth|jaw|throat|nape)/.test(id) ? 0 : 1;
    const type = SPOT[{ekg: 'target', steth: 'target', stethback: 'target', press: 'pain', needle: 'target', breath: 'target', beat: 'target', cough: 'target', coughblood: 'target', vomit: 'target', vomitblood: 'pain', melena: 'target', stoolblood: 'pain', diarrhea: 'target', constip: 'target', urineburn: 'burn', urineblood: 'target', urine: 'target', spin: 'target', faint: 'target', weak: 'numb', sweat: 'target', fever: 'burn', infarct: 'pain', stone: 'pain', bleedin: 'pain', bleed: 'cut', pelvicbleed: 'pain', scan: 'target', hold: 'target'}[fx] || fx] ?? 4;
    const spots = [[sp.p, sp.r, type], ...(v.also || []).map(a => [this.spot(a).p, this.spot(a).r, type])]; if (v.spotOff) spots[0][0] = sp.p.clone().add(V(v.spotOff, -.004, 0)); this.setSpots(spots); const one = !skinOnly && v.hi?.length === 1 && M.mesh[v.hi[0]]; this.target = {p: one ? one.geometry.boundingBox.getCenter(V(0, 0, 0)) : sp.p.clone(), id};
    this.effect(fx, sp, v, ctx); this.frameSpot(v.radiate ? {...sp, d: 1.25, p: this.mid(ctx)} : sp, v.wide || v.radiate && !ctx.spreadBack, 0); if (ctx.spreadBack && v.radiate) this.rollTo = 0;
    return id;
  }
  mid(ctx) { const a = (ctx.spread || []).map(s => this.spot(s).p); const c = V(0, 0, 0); a.forEach(p => c.add(p)); return c.multiplyScalar(1 / Math.max(1, a.length)); }
  setSpots(list) { const u = this.U; this.spotOn = []; list.slice(0, NS).forEach(([p, r, t], i) => { u.uSpot.value[i].set(p.x, p.y, p.z, r); u.uType.value[i] = t; this.spotOn[i] = 1; }); }
  // Just point at a region (hints, atlas)
  point(id, opts = {}) { const R = region(id); if (!R) return; return this.show({r: id, fx: opts.fx || 'target', hi: opts.hi || R.hi, ...opts}); }
  atlas() { this.free = true; this.clear(); this.free = true; this.apply(); this.fly(V(-.75, 2.45, .85), V(0, 1.0, -.12)); }
  setLayer(k, v) { this.manual[k] = v; if (this.free) this.apply(); }
  apply() { const m = this.manual, M = this.m; this.headT = 0; this.xray(m.skin); const thin = m.skin < .97; for (const n in M.mesh) { const u = M.mesh[n].userData, s = u.sys; if (n === 'skin') continue; if (n === 'liner') u.ta = thin ? 0 : 1; else if (CLOTH.includes(n)) u.ta = m.skin > .4 ? 1 : 0; else if (n === 'hair' || n === 'brows') u.ta = m.skin > .5 ? 1 : 0; else u.ta = thin && m[s] ? (/^airways/.test(n) || s === 'organs' && /^breast/.test(n) ? 0 : 1) : 0; } }
  highlight(name) { const M = this.m; for (const n in M.mesh) { const u = M.mesh[n].userData; u.thi = name && baseName(n) === baseName(name) ? 1 : 0; } }

  // ---------- picking ----------
  pick(e) {
    if (!this.onPick || !this.m) return; const b = this.canvas.getBoundingClientRect(), p = new T.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); this.cam.updateMatrixWorld(); this.ray.setFromCamera(p, this.cam);
    if (this.free && this.manual.skin < .5) { const t = Object.values(this.m.mesh).filter(m => m.visible && m.userData.a > .5 && ORGANS[baseName(m.name)]); const h = this.ray.intersectObjects(t, false)[0]; if (h) { this.onPick({organ: h.object.name}); return; } }
    const h = this.ray.intersectObject(this.m.mesh.skin, false)[0]; if (!h) return; const q = this.body.worldToLocal(h.point.clone()); this.onPick({region: this.nearest(q), point: q});
  }
  nearest(q) { let best = null, bd = 1e9; for (const id in this.m.spots) { if (id === 'heart') continue; const s = this.m.spots[id], d = s.p.distanceTo(q) - Math.min(s.r, .06) * .55; if (d < bd) { bd = d; best = id; } } return best; }
  hits(id, ok, q) { return ok.includes(id) || !!q && ok.some(k => { const s = this.m.spots[k]; return s && s.p.distanceTo(q) < Math.max(s.r * 1.15, .045); }); }

  // ---------- effects ----------
  initFx() {
    const N = this.N = 420, g = this.pg = new T.BufferGeometry(); this.pp = new Float32Array(N * 3); this.pc = new Float32Array(N * 4); this.ps = new Float32Array(N); g.setAttribute('position', new T.BufferAttribute(this.pp, 3)); g.setAttribute('aC', new T.BufferAttribute(this.pc, 4)); g.setAttribute('aS', new T.BufferAttribute(this.ps, 1)); this.parts = Array.from({length: N}, () => ({l: 0}));
    const mt = new T.ShaderMaterial({transparent: true, depthWrite: false, depthTest: false, vertexShader: 'attribute vec4 aC;attribute float aS;varying vec4 c;void main(){c=aC;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=aS*900./-p.z;}', fragmentShader: 'varying vec4 c;void main(){vec2 q=gl_PointCoord-.5;float d=length(q);if(d>.5)discard;float h=smoothstep(.32,.0,length(q+vec2(.12,.14)));gl_FragColor=vec4(c.rgb+h*.35,c.a*smoothstep(.5,.36,d));}'}); this.pts = new T.Points(g, mt); this.pts.frustumCulled = false; this.pts.renderOrder = 40; this.s.add(this.pts); this.emit = []; this.paths = [];
    // stethoscope and gloved fingers
    const metal = new T.MeshStandardMaterial({color: '#d7dcdc', metalness: .9, roughness: .22}), rub = new T.MeshStandardMaterial({color: '#16383c', roughness: .5}); const st = this.steth = new T.Group(); const d1 = new T.Mesh(new T.CylinderGeometry(.022, .024, .011, 40), metal); d1.rotation.x = Math.PI / 2; const d2 = new T.Mesh(new T.CylinderGeometry(.013, .017, .016, 32), metal); d2.rotation.x = Math.PI / 2; d2.position.z = .012; const tb = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([V(0, 0, .018), V(-.03, -.02, .05), V(-.12, -.12, .11), V(-.3, -.35, .2), V(-.5, -.75, .3)]), 50, .0055, 12), rub); st.add(d1, d2, tb);
    const glove = new T.MeshPhysicalMaterial({color: '#5b86c9', roughness: .42, sheen: .5, sheenColor: new T.Color('#cfe0ff')}), hd = this.hand = new T.Group(); [[-.03, .000, .062], [-.0105, .012, .07], [.0105, .01, .068], [.03, -.002, .058]].forEach(([x, y, l]) => { const f = new T.Mesh(new T.CapsuleGeometry(.0092, l, 6, 14), glove); f.position.set(x, y - l / 2, .021); f.rotation.x = .34; const k = new T.Mesh(new T.SphereGeometry(.0105, 14, 10), glove); k.position.set(x, y - l * .9, .033); hd.add(f, k); }); const pm = new T.Mesh(new T.SphereGeometry(1, 28, 18), glove); pm.scale.set(.043, .052, .017); pm.position.set(0, -.108, .046); pm.rotation.x = .2; const th = new T.Mesh(new T.CapsuleGeometry(.0105, .045, 6, 14), glove); th.position.set(.047, -.092, .036); th.rotation.set(.3, 0, -.6); const cf = new T.Mesh(new T.CylinderGeometry(.034, .031, .16, 24), glove); cf.position.set(0, -.215, .072); cf.rotation.x = .2; const slv = new T.Mesh(new T.CylinderGeometry(.052, .043, .3, 28), new T.MeshStandardMaterial({color: '#f4f6f6', roughness: .9})); slv.position.set(0, -.41, .113); slv.rotation.x = .2; hd.add(pm, th, cf, slv);
    const nd = this.needle = new T.Group(); const hub = new T.Mesh(new T.CylinderGeometry(.0055, .0045, .03, 16), new T.MeshStandardMaterial({color: '#e58ab0', roughness: .3})), wing = new T.Mesh(new T.BoxGeometry(.034, .012, .002), hub.material), ln = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([V(0, -.015, 0), V(-.01, -.05, .02), V(-.06, -.09, .05), V(-.18, -.05, .12), V(-.3, .1, .3)]), 40, .0024, 8), new T.MeshStandardMaterial({color: '#eaf6f8', roughness: .2})); nd.add(hub, wing, ln);
    const plane = this.scanP = new T.Mesh(new T.PlaneGeometry(.9, .34), new T.MeshBasicMaterial({color: '#59e1ff', transparent: true, opacity: .16, side: T.DoubleSide, depthWrite: false})); plane.rotation.x = Math.PI / 2; plane.renderOrder = 39; const ring = this.ring = new T.Group(); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, st = new T.Mesh(new T.OctahedronGeometry(i % 3 ? .007 : .011), new T.MeshStandardMaterial({color: i % 2 ? '#ffd34d' : '#ffffff', emissive: '#c98a10', emissiveIntensity: .5})); st.position.set(Math.cos(a) * .15, 0, Math.sin(a) * .15); ring.add(st); }
    // ECG leads
    const ld = this.leads = new T.Group(); this.tools = [st, hd, nd, plane, ring, ld]; this.tools.forEach(o => { o.visible = false; this.fx.add(o); });
  }
  effect(fx, sp, v, ctx) {
    const M = this.m, c = n => { const b = M.mesh[n]?.geometry.boundingBox; return b ? b.getCenter(V(0, 0, 0)) : sp.deep.clone(); }, at = n => M.spots[n]?.p.clone(), nrm = sp.n === 'b' ? V(0, 0, -1) : sp.n === 's' ? V(sp.q, 0, .3) : V(0, 0, 1), mouth = M.mouth.clone().add(V(0, 0, .01)); const E = o => this.emit.push({acc: 0, ...o}), path = (pts, col, o = {}) => this.paths.push({c: new T.CatmullRomCurve3(pts, false, 'centripetal'), col: new T.Color(col), n: 16, sp: .32, size: .02, ...o});
    const st = c('stomach'), oes = [st.clone().add(V(.01, .04, 0)), c('esophagus').add(V(0, .02, 0)), c('trachea').add(V(0, .03, -.015)), M.mouth.clone().add(V(0, -.012, -.06)), mouth], cb = M.mesh.colon.geometry.boundingBox, cx = (x, y, z) => V(cb.min.x + (cb.max.x - cb.min.x) * x, cb.min.y + (cb.max.y - cb.min.y) * y, cb.min.z + (cb.max.z - cb.min.z) * z), gut = [cx(.1, .32, .62), cx(.1, .75, .6), cx(.22, .88, .8), cx(.5, .84, .95), cx(.8, .9, .7), cx(.93, .7, .4), cx(.92, .4, .45), cx(.72, .22, .55), cx(.52, .22, .3), cx(.5, .02, .22)];
    const ur = s => [c('kidney_' + s), c('ureter_' + s).add(V(0, .05, 0)), c('ureter_' + s).add(V(0, -.06, 0)), c('bladder')], out = [c('bladder'), c('bladder').add(V(0, -.05, .01)), c('bladder').add(V(0, -.085, .035))];
    const air = [mouth.clone().add(V(0, -.11, .09)), mouth.clone().add(V(0, -.012, .02)), M.mouth.clone().add(V(0, -.012, -.06)), c('trachea').add(V(0, .03, 0)), c('trachea').add(V(0, -.05, 0))], lungP = [...air, c('lung_r_lower')], lungL = [...air, c('lung_l_lower')];
    if (v.radiate && ctx.spread) { [ctx.spread, ctx.spread2].filter(Boolean).forEach(s => path(s.map(k => { const q = this.spot(k); return q.p.clone(); }), '#ff3b2f', {n: 18, sp: .3, size: .034, pulse: 1})); this.setSpots([...new Set([...ctx.spread, ...(ctx.spread2 || [])])].slice(0, NS).map(k => [this.spot(k).p, this.spot(k).r, 0])); return; }
    if (v.path === 'food') path([mouth, oes[3], oes[2], oes[1], st, c('gallbladder')], '#e8a13a'); if (v.path === 'reflux') path([st, ...oes.slice(1, 3)], '#ff8a2b', {sp: .45});
    if (v.beat || fx === 'beat') this.beatOn = true; if (v.breath) { this.breathOn = true; path(lungP, '#8fdcff'); path(lungL, '#8fdcff'); } if (v.track) this.track = true;
    switch (fx) {
      case 'breath': this.breathOn = true; path(lungP, '#8fdcff'); path(lungL, '#8fdcff'); break;
      case 'hold': this.hold = true; break;
      case 'vomit': path(oes, '#b9c24a', {sp: .55, size: .024}); E({p: mouth, v: V(0, -.42, .2), sp: .1, col: '#b9c24a', rate: 26, life: .8, size: .013}); break;
      case 'vomitblood': path(oes, '#8e1414', {sp: .55, size: .026}); E({p: mouth, v: V(0, -.42, .2), sp: .1, col: '#7a0f0f', rate: 30, life: .8, size: .013}); break;
      case 'cough': E({p: mouth, v: V(0, -.6, .3), sp: .16, col: '#cfd77a', rate: 60, life: .55, size: .009, burst: 1.1}); path([c('lung_r_lower'), ...air.slice().reverse().slice(0, 4)], '#cfd77a', {sp: .6}); break;
      case 'coughblood': E({p: mouth, v: V(0, -.6, .3), sp: .16, col: '#b81818', rate: 60, life: .55, size: .009, burst: 1.1}); path([c('lung_r_lower'), ...air.slice().reverse().slice(0, 4)], '#c21c1c', {sp: .6}); break;
      case 'melena': path(gut, '#17110f', {n: 34, sp: .12, size: .03}); break;
      case 'stoolblood': path(gut.slice(5), '#c21818', {n: 18, sp: .22, size: .026}); break;
      case 'diarrhea': path(gut, '#a3742c', {n: 36, sp: .5, size: .022}); break;
      case 'constip': path(gut.slice(4), '#6b4a26', {n: 13, sp: 0, size: .036}); break;
      case 'urine': case 'urineburn': case 'urineblood': { const col = fx === 'urineblood' ? '#c21a1a' : '#f0c52e'; path(ur('l'), col, {sp: .28, size: .016}); path(ur('r'), col, {sp: .28, size: .016}); path(out, col, {n: 9, sp: .7, size: .02}); break; }
      case 'pelvicbleed': path([c('uterus'), c('uterus').add(V(0, -.05, -.005)), c('uterus').add(V(0, -.11, .01))], '#c4161c', {n: 12, sp: .4, size: .024}); break;
      case 'bleed': E({p: sp.p.clone().add(nrm.clone().multiplyScalar(.004)), v: nrm.clone().multiplyScalar(.12), sp: .05, col: '#b30f14', rate: 34, life: .9, size: .011, grav: 1, drip: 1}); break;
      case 'bleedin': E({p: st, v: V(0, -.02, .02), sp: .07, col: '#c4161c', rate: 40, life: 1.1, size: .013}); path([st, ...gut.slice(3, 9)], '#5a0d0d', {n: 26, sp: .16, size: .024}); break;
      case 'stone': path(ur('r').map((p, i) => p.add(V(0, 0, i ? 0 : .005))), '#ffe08a', {n: 1, sp: .1, size: .055}); break;
      case 'sweat': E({p: this.spot('head').p.clone().add(V(0, .015, .004)), v: V(0, -.03, .03), sp: .05, col: '#bfe9ff', rate: 16, life: 1.3, size: .009, grav: .25, wide: .055}); break;
      case 'fever': this.feverT = 1; this.U.uFever.value = 1; E({p: this.spot('chest').p.clone(), v: V(0, 0, .16), sp: .03, col: '#ff8a4a', rate: 24, life: 1.6, size: .014, wide: .16, tall: .3}); break;
      case 'spin': this.tool = {o: this.ring, k: 'spin', p: this.spot('head').deep.clone().add(V(0, .07, .02))}; break;
      case 'faint': this.tool = {o: this.ring, k: 'spin', p: this.spot('head').deep.clone().add(V(0, .07, .02))}; this.closed = true; break;
      case 'steth': this.tool = {o: this.steth, k: 'rest', p: sp.p.clone().add(V(0, 0, .006))}; break;
      case 'stethback': this.tool = {o: this.steth, k: 'rest', p: sp.p.clone().add(V(0, 0, -.006)), flip: 1}; break;
      case 'press': this.tool = {o: this.hand, k: 'press', p: sp.p.clone(), n: nrm, flip: sp.n === 'b'}; break;
      case 'needle': this.tool = {o: this.needle, k: 'rest', p: sp.p.clone().add(V(0, 0, .006))}; E({p: sp.p.clone(), v: V(0, .02, .02), sp: .02, col: '#b30f14', rate: 5, life: .7, size: .006}); break;
      case 'scan': this.tool = {o: this.scanP, k: 'scan', p: sp.p.clone().setZ(0)}; break;
      case 'ekg': { this.leads.clear(); const pad = new T.MeshStandardMaterial({color: '#ffffff', roughness: .5}), stud = new T.MeshStandardMaterial({color: '#d13b30', metalness: .3, roughness: .3}); const h = M.spots.heart.p; [[-.05, .02], [-.012, .02], [.02, -.005], [.048, -.028], [.078, -.03], [.1, -.028]].forEach(([x, y]) => { const o = V(h.x - .012 + x, h.y + y, 1); this.ray.set(this.body.localToWorld(o.clone()), V(0, 0, -1).transformDirection(this.body.matrixWorld)); const q = this.ray.intersectObject(M.mesh.skin, false)[0]; if (!q) return; const w = this.body.worldToLocal(q.point.clone()), a = new T.Mesh(new T.CylinderGeometry(.013, .013, .003, 24), pad), b = new T.Mesh(new T.SphereGeometry(.0055, 14, 10), stud); a.position.copy(w); a.quaternion.setFromUnitVectors(V(0, 1, 0), q.face.normal); b.position.copy(w).addScaledVector(q.face.normal, .004); this.leads.add(a, b); }); this.tool = {o: this.leads, k: 'still'}; this.beatOn = true; break; }
      case 'infarct': this.beatOn = !!v.beat; break;
    }
  }
  spawn(e) { const q = this.parts.find(p => p.l <= 0); if (!q) return; const R = () => Math.random() * 2 - 1, p = e.p.clone(); if (e.wide) { p.x += R() * e.wide; p.y += R() * (e.tall || .02); } this.body.localToWorld(p); const v = e.v.clone().add(V(R() * e.sp, R() * e.sp, R() * e.sp)); v.transformDirection(this.body.matrixWorld).multiplyScalar(e.v.length() * (1 + R() * .3) + Math.random() * e.sp); Object.assign(q, {l: e.life * (.7 + Math.random() * .5), L: e.life, p, v, g: e.grav || 0, c: new T.Color(e.col), s: e.size * (.6 + Math.random() * .8)}); }
  label(html) { this.tagHTML = html; this.tagF = true; this.tag.innerHTML = ''; if (html) { const [a, b] = html; const x = document.createElement('b'); x.textContent = a; x.lang = 'es'; this.tag.append(x); if (b) { const y = document.createElement('span'); y.textContent = b; this.tag.append(y); } } this.tag.classList.toggle('on', !!html); }

  // ---------- every frame ----------
  frame() {
    const dt = Math.min(.05, this.clock.getDelta()), t = this.t += dt, k = 1 - Math.exp(-dt * 6), U = this.U; U.uT.value = t; const M = this.m; this.room.monitor(t);
    if (this.tw) { const w = this.tw; w.t = Math.min(1, w.t + dt / 1.15); const e = ease(w.t); this.cam.position.lerpVectors(w.p0, w.p1, e); this.cam.position.y += Math.sin(e * Math.PI) * .12; this.ctl.target.lerpVectors(w.t0, w.t1, e); if (w.t >= 1) this.tw = null; } this.ctl.update();
    if (M) {
      this.roll += (this.rollTo - this.roll) * (1 - Math.exp(-dt * 4.5)); this.rollG.rotation.y = this.roll; this.rollG.position.z = this.lift + .1 * Math.min(1, this.roll / 1.2);
      const A = this.skinA; A.value += ((this.skinT ?? 1) - A.value) * k; if (Math.abs(A.value - this.skinT) < .004) A.value = this.skinT; const sm = M.mesh.skin.material, tr = A.value < .985; if (sm.transparent !== tr) { sm.transparent = tr; sm.needsUpdate = true; } M.mesh.skin.castShadow = true;
      for (const n in M.mesh) { const o = M.mesh[n], u = o.userData; if (n === 'skin') continue; u.a += (u.ta - u.a) * k; u.hi += (u.thi - u.hi) * k; if (n === 'liner') { o.visible = A.value > .7 && u.ta > .5; continue; } o.visible = u.a > .015; if (!o.visible) continue; const m = o.material, solid = u.a > .985 && !CLOTH.includes(n); m.opacity = solid ? 1 : u.a; m.depthWrite = u.a > .6; if (m.transparent === solid) { m.transparent = !solid; m.needsUpdate = true; } if (CLOTH.includes(n)) { o.castShadow = u.a > .5; continue; } if (u.base && ORGANS[baseName(n)]) { const pulse = .55 + .45 * Math.sin(t * 4.2); m.emissive.copy(u.base).multiplyScalar(u.hi * (.1 + .3 * pulse)); m.color.copy(u.base); m.envMapIntensity = 1 - .5 * u.hi; m.clearcoat = u.sys === 'organs' ? .35 * (1 - .7 * u.hi) : 0; } }
      U.uHead.value.set(U.uHead.value.x + ((this.headT ?? 1) - U.uHead.value.x) * k, M.H * .838, M.H * .872); const dk = Math.max(0, 1 - A.value) / .7; this.room.sheet.color.set('#f5f7f6').lerp(DK, Math.min(1, dk) * .9); this.room.linen.color.set('#fbfcfc').lerp(DK, Math.min(1, dk) * .75);
      const vis = Math.max(A.value, U.uHead.value.x) > .6; const rr = this.vis?.fx === 'breath' ? 1.7 : 1.15, br = this.hold ? 1 : .5 - .5 * Math.cos(t * rr * 1.6); U.uBreath.value += ((this.hold ? 1.2 : this.breathOn ? br * 1.9 : br * .7) - U.uBreath.value) * k; const ls = 1 + U.uBreath.value * .035; for (const n of ['lung_l_upper', 'lung_l_lower', 'lung_r_upper', 'lung_r_middle', 'lung_r_lower']) this.scale(M.mesh[n], ls);
      const hz = this.room ? (this.beatHz || 1.4) : 1.4, ph = t * hz % 1, bt = Math.exp(-Math.pow((ph - .12) * 14, 2)) + .5 * Math.exp(-Math.pow((ph - .34) * 14, 2)); this.scale(M.mesh.heart, 1 + bt * (this.beatOn ? .085 : .03)); this.scale(M.mesh.coronary_arteries, 1 + bt * (this.beatOn ? .085 : .03), M.mesh.heart);
      // face
      const camL = this.body.worldToLocal(this.cam.position.clone()); let bl = Math.pow(Math.max(0, Math.sin(t * .9) * Math.sin(t * .37 + 1)), 60) > .3 || (t % 4.1) < .13 ? 1 : 0; if (this.closed) bl = 1; this.lidK = (this.lidK || 0) + (bl - (this.lidK || 0)) * (1 - Math.exp(-dt * 28)); M.eyes.forEach(e => { e.visible = vis; const d = camL.clone().sub(e.position); let y = Math.atan2(d.x, d.z), x = -Math.atan2(d.y, Math.hypot(d.x, d.z)); if (this.track) { y = Math.sin(t * 1.3) * .5; x = Math.cos(t * .8) * .12; } e.userData.piv.rotation.set(T.MathUtils.clamp(x, -.28, .3), T.MathUtils.clamp(y, -.5, .5), 0); e.userData.lid.rotation.x = -.3 + this.lidK * 1.15; });
      U.uTalk.value += ((this.talking ? .5 + .5 * Math.sin(t * 17) * Math.sin(t * 7.3 + 1) : 0) - U.uTalk.value) * (1 - Math.exp(-dt * 20));
      if (!this.vis || !/faint/.test(this.vis.fx || '')) this.closed = false;
      for (let i = 0; i < NS; i++) U.uK.value[i] += ((this.spotOn?.[i] ? 1 : 0) - U.uK.value[i]) * k;
      // tools
      this.tools.forEach(o => o.visible = this.tool?.o === o); if (this.tool) { const w = this.tool, o = w.o; if (w.p) o.position.copy(w.p); o.rotation.set(0, w.flip ? Math.PI : 0, 0); if (w.k === 'press') { const c = Math.max(0, Math.sin(t * 2.1)); o.position.addScaledVector(w.n, .028 - c * .026); U.uSpot.value[0].w = M.spots[this.target.id]?.r * (.75 + c * .35); } if (w.k === 'spin') { o.rotation.set(.35, t * 3, .15); } if (w.k === 'scan') { const y = Math.sin(t * 1.5) * .15; o.position.y += y; o.rotation.set(Math.PI / 2, 0, 0); U.uScan.value = o.position.y; } }
      // particles
      for (const e of this.emit) { if (still && e.rate > 10) e.rate = 10; if (e.burst && (t % e.burst) > .22) continue; e.acc += dt * e.rate * (e.burst ? 2.5 : 1); while (e.acc > 1) { e.acc--; this.spawn(e); } }
      let i = 0; const put = (p, c, a, s) => { if (i >= this.N) return; p.toArray(this.pp, i * 3); this.pc[i * 4] = c.r; this.pc[i * 4 + 1] = c.g; this.pc[i * 4 + 2] = c.b; this.pc[i * 4 + 3] = a; this.ps[i++] = s; }; const tmp = V(0, 0, 0), hs = this.h * this.r.getPixelRatio() / 900 / Math.tan(this.cam.fov * Math.PI / 360) * .5;
      for (const w of this.paths) for (let j = 0; j < w.n; j++) { const q = w.sp ? ((j / w.n + t * w.sp) % 1) : (j + .5) / w.n + Math.sin(t * 2) * .004; w.c.getPoint(q, tmp); this.body.localToWorld(tmp); const ed = w.sp ? Math.min(1, Math.min(q, 1 - q) * 9) : 1; put(tmp, w.col, .92 * ed, w.size * (w.pulse ? .55 + .45 * Math.sin(q * 9 - t * 5) : 1) * hs); }
      for (const q of this.parts) if (q.l > 0) { q.l -= dt; q.v.y -= q.g * dt * 2.2; q.p.addScaledVector(q.v, dt); put(q.p, q.c, Math.min(1, q.l / q.L * 2.2), q.s * hs); }
      this.pg.setDrawRange(0, i); this.pg.attributes.position.needsUpdate = this.pg.attributes.aC.needsUpdate = this.pg.attributes.aS.needsUpdate = true;
      if (this.tagHTML && this.target) { const p = this.body.localToWorld(this.target.p.clone()).project(this.cam); let x = (p.x * .5 + .5) * this.w, y = (-p.y * .5 + .5) * this.h, lim = this.w - this.pad.r; if (this.tagF) { this.tagF = false; this.tagW = Math.max(...[...this.tag.children].map(c => c.offsetWidth)); } const over = Math.max(0, Math.min(x, lim - 24) + this.tagW - 14 - lim + 12); this.tag.style.setProperty('--dx', `${-over}px`); this.tag.style.transform = `translate(${Math.max(24, Math.min(lim - 24, x))}px,${Math.max(150, Math.min(this.h - this.pad.b - 20, y))}px)`; }
    }
    this.r.render(this.s, this.cam);
  }
  scale(m, s, about) { if (!m) return; const c = (about || m).geometry.boundingSphere.center; m.scale.setScalar(s); m.position.copy(c).multiplyScalar(1 - s); }
}

let ET; function eyeTex() { if (ET) return ET; const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#efe9e3'; x.fillRect(0, 0, 1024, 512); const gx = 512, gy = 256; x.save(); x.translate(gx, gy); let g = x.createRadialGradient(0, 0, 10, 0, 0, 82); g.addColorStop(0, '#6b3f1f'); g.addColorStop(.7, '#4a2912'); g.addColorStop(.93, '#24130a'); g.addColorStop(1, '#efe9e300'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 82, 0, 7); x.fill(); x.strokeStyle = '#9a693955'; for (let i = 0; i < 90; i++) { const a = i / 90 * 6.283; x.beginPath(); x.moveTo(Math.cos(a) * 34, Math.sin(a) * 34); x.lineTo(Math.cos(a) * 70, Math.sin(a) * 70); x.stroke(); } x.fillStyle = '#060404'; x.beginPath(); x.arc(0, 0, 33, 0, 7); x.fill(); x.restore(); ET = new T.CanvasTexture(c); ET.colorSpace = T.SRGBColorSpace; return ET; }

function patch(s, skin, gown) {
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
varying vec3 vB; varying vec3 vBN; uniform vec4 uSpot[${NS}]; uniform float uType[${NS}]; uniform float uK[${NS}]; uniform float uBreath,uTalk,uT; uniform vec3 uChest,uMouth;`)
  .replace('#include <begin_vertex>', `#include <begin_vertex>
vB=position; vBN=normal;
{ vec3 q=(position-uChest)/vec3(.17,.2,.2); float w=exp(-dot(q,q))*max(normal.z,0.); transformed.z+=w*uBreath*.009; }
${skin ? `for(int i=0;i<${NS};i++){ if(uType[i]>1.5&&uType[i]<2.5){ float d=distance(position,uSpot[i].xyz)/uSpot[i].w; transformed+=normal*uK[i]*(.009+.002*sin(uT*3.))*smoothstep(1.35,0.,d);} }
{ vec3 m=position-uMouth; float w=exp(-(m.x*m.x*900.+m.z*m.z*300.))*smoothstep(.0015,-.004,m.y)*smoothstep(-.055,-.012,m.y); transformed.y-=w*uTalk*.0062; }` : ''}`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vB; varying vec3 vBN; uniform vec4 uSpot[${NS}]; uniform float uType[${NS}]; uniform float uK[${NS}]; uniform float uT,uFever,uScan; uniform vec3 uHead; uniform vec3 uMouth; ${skin ? 'uniform float uA;' : ''} float gA=0.; vec3 gE=vec3(0.);
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float ns(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}`);
  if (skin) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
{ float n=ns(vB*38.)*.6+ns(vB*160.)*.4; diffuseColor.rgb*=.9+.2*n; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.12,.86,.82),smoothstep(.45,.8,ns(vB*14.))*.35);
 vec3 lp=(vB-uMouth)/vec3(.0225,.0085,.03); float lip=smoothstep(1.15,.7,length(lp)); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.86,.55,.54),lip*.75);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.2,.12),uFever*(.2+.08*sin(uT*2.5)));
 for(int i=0;i<${NS};i++){ float k=uK[i]; if(k<.01)continue; float ty=uType[i],r=uSpot[i].w,d=distance(vB,uSpot[i].xyz)/r; if(d>1.6)continue; float core=smoothstep(1.,.0,d),pu=.5+.5*sin(uT*4.2);
  if(ty<.5){ float ring=smoothstep(.12,.0,abs(d-fract(uT*.55)*1.45))*(1.-fract(uT*.55)); vec3 c=vec3(.93,.07,.05); float a=clamp(core*(.72+.28*pu)+ring*.75,0.,1.)*k; diffuseColor.rgb=mix(diffuseColor.rgb,c,a); gE+=c*a*.55; gA=max(gA,a*.8); }
  else if(ty<1.5){ float nn=step(.56,ns(vB*420.+floor(uT*9.)*3.7)); float a=smoothstep(1.15,.6,d)*(.3+.6*nn)*k; vec3 c=mix(vec3(.35,.32,.85),vec3(.85,.87,1.),nn); diffuseColor.rgb=mix(diffuseColor.rgb,c,a); gE+=c*a*.22; gA=max(gA,a*.8); }
  else if(ty<2.5){ float a=smoothstep(1.3,.2,d)*k; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.24,.25),a*.62); gA=max(gA,a*.75); }
  else if(ty<3.5){ float f=ns(vec3(vB.xy*75.-vec2(0.,uT*1.6),uT*.8)); float a=smoothstep(1.2,.1,d+f*.45)*k; vec3 c=mix(vec3(.95,.18,.03),vec3(1.,.72,.12),f); diffuseColor.rgb=mix(diffuseColor.rgb,c,a); gE+=c*a*.6; gA=max(gA,a*.85); }
  else if(ty<4.5){ float edge=smoothstep(.09,.0,abs(d-1.)); float a=clamp(smoothstep(1.05,.2,d)*(.24+.16*pu)+edge*.9,0.,1.)*k; vec3 c=vec3(.02,.74,.76); diffuseColor.rgb=mix(diffuseColor.rgb,c,a); gE+=c*a*.35; gA=max(gA,a*.75); }
  else if(ty<5.5){ float a=smoothstep(.62,.78,ns(vB*95.))*smoothstep(1.5,.7,d)*k; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.16,.16),a*.85); gA=max(gA,a*.8); }
  else if(ty<6.5){ float a=smoothstep(1.,.3,d+ns(vB*60.)*.4)*k; diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.28,.1,.36),vec3(.35,.38,.14),smoothstep(.3,.9,d)),a*.75); gA=max(gA,a*.8); }
  else if(ty>7.5){ vec2 q=(vB.xy-uSpot[i].xy)*mat2(.86,.5,-.5,.86); float e=length(q/vec2(.0075,.031)+vec2(ns(vB*300.)-.5)*.35); float a=smoothstep(1.25,.75,e)*k,rd=smoothstep(2.6,1.,e)*k*.6; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75,.16,.13),rd); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.3,.005,.01),a); gA=max(gA,max(a,rd)); }
  else { float a=smoothstep(1.2,.0,d)*k; vec3 c=mix(vec3(.93,.12,.07),vec3(.1,.68,.8),smoothstep(-.6,.6,sin(uT*1.1))); diffuseColor.rgb=mix(diffuseColor.rgb,c,a*.8); gE+=c*a*.3; gA=max(gA,a*.75); } }
 float sc=smoothstep(.006,.0,abs(vB.y-uScan)); gE+=vec3(.2,.85,1.)*sc; gA=max(gA,sc); }`)
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=gE;')
    .replace('#include <opaque_fragment>', `float fr=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.2); float hd=uHead.x*smoothstep(uHead.y,uHead.z,vB.y); float aa=mix(uA,1.,hd); float thin=1.-smoothstep(.3,.98,aa); diffuseColor.a=mix(aa,aa*.42+fr*.62,thin); diffuseColor.a=max(diffuseColor.a,gA*(.72+.28*uA)); if(uA>.985)diffuseColor.a=1.; if(uA<.02&&gA<.01)discard;
#include <opaque_fragment>`);
  if (gown) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
{ vec2 g=vec2(atan(vB.x,vB.z)*.17,vB.y)*46.; vec2 c=fract(g+vec2(mod(floor(g.y),2.)*.5,0.))-.5; float dt=min(length(c),10.); float m=smoothstep(.13,.1,abs(c.x)+abs(c.y)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.42,.5),m*.75); }`);
}
