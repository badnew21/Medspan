// Spanish audio. Recorded clips in audio/ come first; the browser's own voice is the backup.
// audio/index.json: {pack: {line: [byte offset, byte length]}}; each pack is MP3 clips laid end to end.
const G = globalThis, syn = G.speechSynthesis, SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
export const speech = {on: true, slow: false, last: null};
export const clean = s => s.replace(/\([^)]*\)/g, '').replace(/…/g, ', ').replace(/\s+/g, ' ').trim().replace(/\.$/, '');

let voices = []; const load = () => { voices = (syn?.getVoices() || []).filter(v => /^es/i.test(v.lang)); };
load(); syn?.addEventListener?.('voiceschanged', load);
const FEM = /female|mujer|paulina|m[oó]nica|sabina|dalia|elvira|paloma|helena|laura|luciana|marisol|google/i, MASC = /\bmale|hombre|jorge|juan|diego|ra[uú]l|pablo|carlos|[áa]lvaro/i;
const voice = sex => { const order = v => (/es-(US|MX|419)/i.test(v.lang) ? 0 : 2) + ((sex === 'male' ? MASC : FEM).test(v.name) ? 0 : 1); return [...voices].sort((a, b) => order(a) - order(b))[0]; };

let index, player, url, turn = 0; const packs = {};
const getIndex = () => index ??= fetch('audio/index.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(() => { index = null; return {}; });
const getPack = p => packs[p] ??= fetch(`audio/${p}.mp3`).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).catch(e => { delete packs[p]; throw e; });
const packsFor = (sex, pt) => { const s = sex === 'male' ? 'm' : 'f'; return pt ? [`pt-${pt}`, `feel-${s}`] : [`doc-${s}`, `alt-${s}`, `body-${s}`]; };
async function clip(text, sex, pt) { const ix = await getIndex(), k = clean(text), p = packsFor(sex, pt).find(p => ix[p]?.[k]); if (!p) return null; const [o, n] = ix[p][k]; return new Blob([(await getPack(p)).slice(o, o + n)], {type: 'audio/mpeg'}); }
// Fetch what the next screen will need
export function warm(sex, pt) { if (speech.on) getIndex().then(ix => packsFor(sex, pt).slice(0, 1).forEach(p => ix[p] && getPack(p).catch(() => {}))); }

// Phones only allow sound after a tap, so the first tap unlocks the one player everything uses.
if (G.Audio) { player = new Audio(); player.preservesPitch = player.webkitPreservesPitch = true; const unlock = () => { removeEventListener('pointerup', unlock, true); removeEventListener('keydown', unlock, true); if (!player.src) { player.src = SILENT; player.play().catch(() => {}); } }; addEventListener('pointerup', unlock, true); addEventListener('keydown', unlock, true); }

export function hush() { turn++; syn?.cancel(); if (player) { player.onended = player.onerror = player.onplaying = null; player.pause(); } }
export async function say(text, {sex = 'female', pt, start, end} = {}) {
  hush(); const me = turn; text = clean(text); let done = false, tm; const fin = () => { if (!done && me === turn) { done = true; clearTimeout(tm); end?.(); } }, est = 500 + text.length * 62 * (speech.slow ? 1.4 : 1);
  if (!speech.on || !text) { start?.(); tm = setTimeout(fin, text ? Math.min(1700, est * .45) : 100); return; }
  let b = null; try { b = await clip(text, sex, pt); } catch {} if (me !== turn) return;
  if (b && player) {
    if (url) URL.revokeObjectURL(url); player.src = url = URL.createObjectURL(b); player.defaultPlaybackRate = player.playbackRate = speech.slow ? .72 : 1; player.onplaying = () => start?.(); player.onended = fin; player.onerror = () => { if (me === turn) browser(); }; speech.last = {text, sex, pt, via: 'clip'};
    try { await player.play(); tm = setTimeout(fin, est * 3 + 3000); } catch (e) { if (me === turn && e.name !== 'AbortError') { if (e.name === 'NotAllowedError') fin(); else browser(); } } return;
  }
  browser();
  function browser() {
    speech.last = {text, sex, pt, via: voices.length ? 'browser' : 'none'}; if (!syn || !voices.length) { start?.(); tm = setTimeout(fin, est); return; }
    const u = new SpeechSynthesisUtterance(text), v = voice(sex); u.voice = v; u.lang = v.lang; u.rate = speech.slow ? .68 : .94; u.pitch = (sex === 'male' ? MASC : FEM).test(v.name) ? 1 : sex === 'male' ? .8 : 1.1; u.onstart = () => start?.(); u.onend = u.onerror = fin; tm = setTimeout(fin, est * 2.2 + 1500); syn.speak(u);
  }
}
