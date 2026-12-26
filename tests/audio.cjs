// Checks that every line has a recording and that clips really play, in every voice and at both speeds.
const {chromium} = require('playwright'), {execFileSync} = require('child_process'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const lines = JSON.parse(execFileSync('node', ['--no-warnings', path.join(root, 'tools/voice/lines.mjs')], {maxBuffer: 1e8})), index = JSON.parse(fs.readFileSync(path.join(root, 'audio/index.json')));
let bad = 0; const fail = m => { bad++; console.log('FAIL', m); };
for (const p in lines) { const size = fs.statSync(path.join(root, `audio/${p}.mp3`)).size; for (const t of lines[p]) { const e = index[p]?.[t]; if (!e || e[1] < 1000 || e[0] + e[1] > size) fail(`${p}: no recording for "${t}"`); } }
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', e => fail(e.message));
  await p.route('**/js/main.js', r => r.fulfill({contentType: 'text/javascript', body: ''})); await p.goto(process.argv[2] || 'http://localhost:8124/'); await p.mouse.click(300, 300);
  const got = await p.evaluate(async lines => {
    const {say, speech} = await import('/js/speech.js'), out = [], play = (t, o) => new Promise(r => { const a = performance.now(); let s = 0; say(t, {...o, start: () => s = performance.now(), end: () => r({started: !!s, via: speech.last.via, ms: Math.round(performance.now() - (s || a))})}); });
    for (const k in lines) { const [g, w] = k.split('-'), o = g === 'pt' ? {pt: w, sex: ['ernesto', 'miguel', 'javier', 'mateo'].includes(w) ? 'male' : 'female'} : {sex: w === 'm' ? 'male' : 'female', pt: g === 'feel' ? (w === 'm' ? 'ernesto' : 'lucia') : undefined}; out.push([k, await play(lines[k][1], o)]); }
    const t = lines['doc-f'][3]; const n = await play(t, {sex: 'female'}); speech.slow = true; const s = await play(t, {sex: 'female'}); out.push(['normal', n], ['slow', s]); return out;
  }, lines);
  for (const [k, r] of got) { console.log(k, JSON.stringify(r)); if (r.via !== 'clip' || !r.started || r.ms < 300) fail(k); }
  if (got.at(-1)[1].ms < got.at(-2)[1].ms * 1.2) fail('slow speed is not slower');
  await b.close(); console.log(bad ? `${bad} failures` : 'audio ok'); process.exit(bad ? 1 : 0);
})();
