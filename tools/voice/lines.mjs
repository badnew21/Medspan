// Lists every line the game can say, grouped by audio pack: node lines.mjs > lines.json
import {PHRASES, fill} from '../../js/phrases.js'; import {REGIONS, ORGANS, regionName, FEEL, feelLine} from '../../js/body.js'; import {CASES, toDoctor} from '../../js/cases.js'; import {clean} from '../../js/speech.js';
const out = {}, add = (p, ...t) => t.forEach(s => s && clean(s) && (out[p] ??= new Set()).add(clean(s)));
for (const [s, df] of [['f', true], ['m', false]]) {
  const both = t => [true, false].map(pf => fill(t, {pf, df}));
  for (const p of Object.values(PHRASES)) { add(`doc-${s}`, ...both(p.es), ...(p.trap ? both(p.trap[0]) : [])); p.alts.forEach(a => add(`alt-${s}`, ...both(a[0]))); }
  for (const k in REGIONS) { const R = REGIONS[k], ids = R.s ? [`${k}_l`, `${k}_r`] : [k]; add(`body-${s}`, ...both(R.es), ...both(R.clin || ''), ...R.col.flatMap(c => both(c[0])), ...ids.map(i => regionName(i)[0])); FEEL.forEach(f => ids.forEach(i => add(`feel-${s}`, feelLine(f, regionName(i)[0])))); }
  for (const o of Object.values(ORGANS)) add(`body-${s}`, o[0]);
}
for (const c of CASES) for (const t of c.turns) add(`pt-${c.id}`, toDoctor(t.es, true), toDoctor(t.es, false));
for (const s of 'fm') for (const t of out[`doc-${s}`]) out[`alt-${s}`].delete(t);
for (const s of 'fm') for (const p of ['doc', 'alt']) for (const t of out[`${p}-${s}`]) out[`body-${s}`].delete(t);
console.log(JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, [...v]])), null, 1));
