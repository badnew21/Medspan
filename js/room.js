// Emergency department bay: built from simple geometry so it loads instantly
import * as T from 'three';
const mat = (color, o = {}) => new T.MeshStandardMaterial({color, roughness: .7, ...o});
const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; return b; };
const tube = (pts, r, m, seg = 40) => { const t = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), seg, r, 10), m); t.castShadow = true; return t; };
const cyl = (r, h, m, x, y, z, r2 = r) => { const c = new T.Mesh(new T.CylinderGeometry(r2, r, h, 24), m); c.position.set(x, y, z); c.castShadow = true; return c; };

function roundedBox(w, h, d, r, m) {
  const s = new T.Shape(), x = -w / 2 + r, y = -d / 2 + r;
  s.moveTo(x, -d / 2); s.lineTo(w / 2 - r, -d / 2); s.quadraticCurveTo(w / 2, -d / 2, w / 2, y); s.lineTo(w / 2, d / 2 - r); s.quadraticCurveTo(w / 2, d / 2, w / 2 - r, d / 2); s.lineTo(x, d / 2); s.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r); s.lineTo(-w / 2, y); s.quadraticCurveTo(-w / 2, -d / 2, x, -d / 2);
  const g = new T.ExtrudeGeometry(s, {depth: h - .04, bevelSize: .02, bevelThickness: .02, bevelSegments: 4, curveSegments: 8});
  g.translate(0, 0, -(h - .04) / 2); const b = new T.Mesh(g, m); b.castShadow = b.receiveShadow = true; return b;
}

export function buildRoom(scene) {
  const g = new T.Group(); scene.add(g);
  const steel = mat('#c3cacb', {metalness: .75, roughness: .3}), white = mat('#eef2f1', {roughness: .5}), teal = mat('#2f8f88', {roughness: .9, side: T.DoubleSide}), dark = mat('#20383a');
  // floor with vinyl tiles
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#aebdbb'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) { x.fillStyle = ['#a2b3b1', '#bac7c5', '#96a9a7'][i % 3]; x.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 3, 1.5); }
  x.strokeStyle = '#90a3a1'; x.lineWidth = 3; x.strokeRect(0, 0, 512, 512);
  const ft = new T.CanvasTexture(c); ft.wrapS = ft.wrapT = T.RepeatWrapping; ft.repeat.set(12, 12); ft.colorSpace = T.SRGBColorSpace;
  const floor = new T.Mesh(new T.PlaneGeometry(9, 9), new T.MeshStandardMaterial({map: ft, roughness: .42})); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
  // head wall: pale upper, teal wainscot
  const up = new T.Mesh(new T.PlaneGeometry(9, 2.2), mat('#d9e6e3', {roughness: .95})); up.position.set(0, 2.1, -1.9); up.receiveShadow = true; g.add(up);
  const low = new T.Mesh(new T.PlaneGeometry(9, 1), mat('#5fa39c', {roughness: .9})); low.position.set(0, .5, -1.899); low.receiveShadow = true; g.add(low);
  g.add(box(9, .05, .04, white, 0, 1.01, -1.88), box(9, .12, .03, dark, 0, .06, -1.88));
  // medical gas and power rail
  g.add(box(2.7, .24, .07, white, 0, 1.52, -1.86));
  [['#3aa455', -.95], ['#f3f3f3', -.7], ['#e4c23a', -.45]].forEach(([col, px]) => { const o = cyl(.045, .05, mat(col, {roughness: .4}), px, 1.52, -1.81); o.rotation.x = Math.PI / 2; const i = cyl(.02, .06, steel, px, 1.52, -1.8); i.rotation.x = Math.PI / 2; g.add(o, i); });
  for (let i = 0; i < 4; i++) { g.add(box(.075, .11, .01, mat(i ? '#ffffff' : '#c93c31'), .45 + i * .13, 1.52, -1.82)); [-.02, .02].forEach(s => g.add(box(.007, .02, .004, dark, .45 + i * .13 + s, 1.52, -1.813))); }
  g.add(tube([[-.95, 1.5, -1.78], [-.92, 1.2, -1.7], [-.6, 1.02, -1.5], [-.42, 1.18, -1.2]], .008, mat('#8fd3a4', {roughness: .3, transparent: true, opacity: .8})));
  // curtains on ceiling tracks
  const curtain = (w, folds) => { const p = new T.PlaneGeometry(w, 2.15, folds * 10, 6), a = p.attributes.position; for (let i = 0; i < a.count; i++) { const u = a.getX(i) / w + .5, v = a.getY(i) / 2.15 + .5; a.setZ(i, Math.sin(u * folds * Math.PI * 2) * (.035 + .02 * (1 - v)) + Math.sin(u * folds * 5.1) * .012); } p.computeVertexNormals(); const m = new T.Mesh(p, teal); m.castShadow = m.receiveShadow = true; return m; };
  const c1 = curtain(3.4, 17); c1.rotation.y = -Math.PI / 2; c1.position.set(1.75, 1.35, -.2); const c2 = curtain(1.2, 9); c2.rotation.y = Math.PI / 2; c2.position.set(-2.1, 1.35, -1.25); g.add(c1, c2);
  const tr1 = cyl(.012, 3.6, steel, 1.75, 2.44, -.1); tr1.rotation.x = Math.PI / 2; g.add(tr1);
  // IV pole, bag and line
  const iv = new T.Group(); iv.position.set(-.78, 0, -1.25); iv.add(cyl(.014, 1.95, steel, 0, 1.0, 0)); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, l = box(.26, .022, .03, steel, Math.cos(a) * .13, .06, Math.sin(a) * .13); l.rotation.y = -a; iv.add(l, cyl(.026, .03, dark, Math.cos(a) * .26, .03, Math.sin(a) * .26)); }
  iv.add(box(.3, .012, .012, steel, 0, 1.95, 0));
  const bag = roundedBox(.12, .035, .2, .025, new T.MeshPhysicalMaterial({color: '#dff3f7', roughness: .15, transparent: true, opacity: .62, transmission: 0})); bag.position.set(.12, 1.79, 0); iv.add(bag, box(.08, .06, .038, white, .12, 1.8, 0)); iv.add(cyl(.013, .07, new T.MeshStandardMaterial({color: '#e8f8fb', transparent: true, opacity: .7}), .12, 1.62, 0)); g.add(iv);
  g.add(tube([[-.66, 1.6, -1.25], [-.64, 1.25, -1.15], [-.52, 1.0, -.85], [-.42, 1.02, -.55]], .0035, mat('#e6f6f8', {roughness: .2})));
  // monitor
  const mc = document.createElement('canvas'); mc.width = 640; mc.height = 440; const mt = new T.CanvasTexture(mc); mt.colorSpace = T.SRGBColorSpace;
  const mon = new T.Group(); mon.position.set(.86, 1.98, -1.62); mon.rotation.set(.06, -.42, 0); mon.add(roundedBox(.68, .06, .5, .03, mat('#e3e8e7', {roughness: .5}))); const scr = new T.Mesh(new T.PlaneGeometry(.61, .42), new T.MeshBasicMaterial({map: mt, toneMapped: false})); scr.position.z = .034; mon.add(scr); g.add(mon, box(.05, .05, .26, steel, .9, 1.98, -1.77));
  // supply cart
  const cart = new T.Group(); cart.position.set(1.25, 0, -1.25); cart.rotation.y = -.2; cart.add(roundedBox(.5, .78, .42, .03, mat('#d9423a', {roughness: .5}))); cart.children[0].rotation.x = -Math.PI / 2; cart.children[0].position.y = .5; for (let i = 0; i < 4; i++) { cart.add(box(.46, .16, .012, mat('#e9e4e0'), 0, .22 + i * .19, .222), box(.16, .015, .02, steel, 0, .26 + i * .19, .235)); } cart.add(box(.5, .02, .42, steel, 0, .9, 0)); cart.add(cyl(.035, .12, mat('#f3f7f6'), -.14, .97, .02), cyl(.03, .1, mat('#79b9d8', {roughness: .3}), -.05, .96, -.06)); const gl = box(.22, .08, .12, mat('#2f6fb1'), .11, .95, 0); cart.add(gl); g.add(cart);
  // sharps box and glove boxes
  g.add(box(.17, .26, .13, mat('#d6352b', {roughness: .4}), -1.5, 1.35, -1.82), box(.18, .04, .14, white, -1.5, 1.5, -1.82)); ['#79b9d8', '#8c7cc4', '#79b9d8'].forEach((q, i) => g.add(box(.24, .11, .09, mat(q), -1.5, 1.66 + i * .12, -1.84)));

  // gurney: frame stays level, the top tilts with the patient
  const bed = new T.Group(); g.add(bed); bed.add(box(.55, .06, 1.7, steel, 0, .3, 0), box(.5, .12, .9, white, 0, .38, 0)); [[-.2, -.35], [.2, -.35], [-.2, .35], [.2, .35]].forEach(([a, b]) => bed.add(cyl(.022, .42, steel, a, .56, b))); [[-.3, -.8], [.3, -.8], [-.3, .8], [.3, .8]].forEach(([a, b]) => { const w = cyl(.075, .035, dark, a, .075, b); w.rotation.z = Math.PI / 2; bed.add(w, box(.03, .18, .05, steel, a, .19, b)); });
  const top = new T.Group(); // local axes match the patient: y toward the head, z up out of the mattress
  const sheet = mat('#f5f7f6', {roughness: .95}); const mt1 = roundedBox(.78, .13, 2.0, .06, sheet); mt1.rotation.x = 0; const m2 = new T.Group(); m2.add(mt1); mt1.position.z = -.065; top.add(m2);
  const plat = roundedBox(.8, .05, 2.04, .06, mat('#3c5558')); plat.position.z = -.155; top.add(plat);
  // pillow
  const pg = new T.SphereGeometry(1, 40, 24), pa = pg.attributes.position; for (let i = 0; i < pa.count; i++) { const X = pa.getX(i), Y = pa.getY(i), Z = pa.getZ(i), q = v => Math.sign(v) * Math.pow(Math.abs(v), .55); pa.setXYZ(i, q(X) * .27, q(Y) * .17, Z * .062 * (1 - .25 * Math.exp(-(X * X * 6 + Y * Y * 5)) * (Z > 0 ? 1 : 0))); } pg.computeVertexNormals(); const pil = new T.Mesh(pg, mat('#fbfcfc', {roughness: .95})); pil.castShadow = pil.receiveShadow = true; pil.name = 'pillow'; top.add(pil);
  // rails
  [-1, 1].forEach(s => { [[.12, .74]].forEach(([a, b]) => top.add(tube([[s * .43, a, -.12], [s * .43, a, .05], [s * .43, a + .06, .1], [s * .43, b - .06, .1], [s * .43, b, .05], [s * .43, b, -.12]], .013, steel), tube([[s * .43, a, -.02], [s * .43, b, -.02]], .009, steel, 4))); });
  top.add(roundedBox(.72, .03, .34, .04, mat('#2f6f77'))); const fb = top.children.at(-1); fb.rotation.x = Math.PI / 2; fb.position.set(0, -1.02, .06);

  let vit = {hr: 80, bp: '120/80', sp: 98, rr: 16}, last = 0, px = 0; const mx = mc.getContext('2d');
  const trace = (k, t) => { if (k === 0) { const p = t * vit.hr / 60 % 1; return p < .03 ? 0 : p < .1 ? Math.sin((p - .03) / .07 * Math.PI) * .14 : p > .16 && p < .18 ? -.14 : p >= .18 && p < .21 ? 1 : p >= .21 && p < .24 ? -.28 : p > .34 && p < .5 ? Math.sin((p - .34) / .16 * Math.PI) * (vit.st ? .42 : .24) + (vit.st ? .2 : 0) : vit.st && p >= .24 && p <= .34 ? .32 : 0; } if (k === 1) { const p = t * vit.hr / 60 % 1; return p < .25 ? Math.sin(p / .25 * Math.PI / 2) : Math.exp(-(p - .25) * 3.6) + (p > .42 && p < .6 ? .12 * Math.sin((p - .42) / .18 * Math.PI) : 0); } return .5 + .5 * Math.sin(t * vit.rr / 60 * Math.PI * 2); };
  function monitor(t) {
    if (t - last < 1 / 24) return; const rows = [['#7dffa0', 'ECG', vit.hr, 0, 92], ['#7fe3ff', 'SpO₂', vit.sp, 1, 200], ['#fff27a', 'RESP', vit.rr, 2, 300]];
    if (!last || last === -1) { mx.fillStyle = '#07191b'; mx.fillRect(0, 0, 640, 440); } const x0 = last * 95 % 430, x1 = t * 95 % 430; 
    rows.forEach(([col, , , k, y]) => { mx.fillStyle = '#07191b'; mx.fillRect(x1, y - 62, 16, 78); if (x1 > x0 && last > 0) { mx.strokeStyle = col; mx.lineWidth = 3; mx.beginPath(); mx.moveTo(x0, y - trace(k, last) * 48); mx.lineTo(x1, y - trace(k, t) * 48); mx.stroke(); } });
    if (Math.floor(t * 2) !== Math.floor(last * 2) || last <= 0) { mx.fillStyle = '#07191b'; mx.fillRect(448, 0, 192, 440); mx.fillRect(0, 340, 640, 100); rows.forEach(([col, n, v, , y]) => { mx.fillStyle = col; mx.font = '600 20px sans-serif'; mx.fillText(n, 462, y - 58); mx.font = '700 66px sans-serif'; mx.fillText(v, 462, y + 4); }); mx.fillStyle = '#fff'; mx.font = '600 20px sans-serif'; mx.fillText('NIBP', 20, 366); mx.font = '700 50px sans-serif'; mx.fillText(vit.bp, 20, 418); if (vit.t) { mx.fillStyle = '#ffb27a'; mx.font = '600 20px sans-serif'; mx.fillText('TEMP °C', 330, 366); mx.font = '700 50px sans-serif'; mx.fillText(vit.t.toFixed(1), 330, 418); } }
    last = t; mt.needsUpdate = true;
  }
  return {group: g, top, sheet, linen: pil.material, pillow: pil, monitor, setVitals(v) { vit = v; last = -1; }};
}
