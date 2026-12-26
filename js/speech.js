// Spanish speech through the browser's own voices
let voices = []; const syn = self.speechSynthesis; const load = () => { voices = (syn?.getVoices() || []).filter(v => /^es/i.test(v.lang)); };
load(); syn?.addEventListener?.('voiceschanged', load);
export const speech = {on: true, slow: false, get ready() { return voices.length > 0; }};
const FEM = /female|mujer|paulina|m[oó]nica|sabina|dalia|elvira|paloma|helena|laura|luciana|marisol|google/i, MASC = /\bmale|hombre|jorge|juan|diego|ra[uú]l|pablo|carlos|[áa]lvaro/i;
function voice(sex) { const order = v => (/es-(US|MX|419)/i.test(v.lang) ? 0 : 2) + ((sex === 'male' ? MASC : FEM).test(v.name) ? 0 : 1); return [...voices].sort((a, b) => order(a) - order(b))[0]; }
export function say(text, {sex = 'female', start, end} = {}) {
  text = text.replace(/\([^)]*\)/g, '').replace(/…/g, ', ').trim(); if (syn) syn.cancel();
  let done = false; const fin = () => { if (!done) { done = true; clearTimeout(tm); end?.(); } }; const est = 500 + text.length * 62 * (speech.slow ? 1.4 : 1); let tm;
  if (!speech.on || !text) { start?.(); tm = setTimeout(fin, text ? Math.min(1700, est * .45) : 100); return; }
  if (!syn || !voices.length) { start?.(); tm = setTimeout(fin, est); return; }
  const u = new SpeechSynthesisUtterance(text), v = voice(sex); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'es-MX'; u.rate = speech.slow ? .68 : .94; u.pitch = v && (sex === 'male' ? MASC : FEM).test(v.name) ? 1 : sex === 'male' ? .8 : 1.1;
  u.onstart = () => start?.(); u.onend = u.onerror = fin; tm = setTimeout(fin, est * 2.2 + 1500); syn.speak(u);
}
export const hush = () => syn?.cancel();
