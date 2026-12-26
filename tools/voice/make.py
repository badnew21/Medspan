"""Record the game's lines: make.py gen|check|pack  (see README.md)

gen    speak every line in lines.json that has no recording yet (or that failed the check)
check  transcribe the recordings with Whisper and score them against the script
pack   write ../../audio/*.mp3 and index.json
"""
import json, os, re, subprocess, sys, unicodedata, difflib, hashlib
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
import numpy as np, soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__)); W = os.environ.get('VOICE_WORK', HERE + '/work'); TTS = os.environ.get('VOICE_TTS', HERE + '/supertonic'); ASR = os.environ.get('VOICE_ASR', HERE + '/whisper-small')
LINES = json.load(open(W + '/lines.json')); os.makedirs(W + '/wav', exist_ok=True); SCORES = W + '/scores.json'
VOICE = {'doc-f': 0, 'alt-f': 0, 'body-f': 0, 'doc-m': 6, 'alt-m': 6, 'body-m': 6, 'feel-f': 1, 'feel-m': 9, 'pt-ernesto': 9, 'pt-lucia': 1, 'pt-rosa': 2, 'pt-miguel': 7, 'pt-carmen': 4, 'pt-javier': 8, 'pt-elena': 3, 'pt-mateo': 5}
SPOKEN = [('911', 'nueve uno uno'), ('«aaa»', '¡aaaah!')]
ITEMS = [(VOICE[p], t) for p in LINES for t in LINES[p]]; ITEMS = list(dict.fromkeys(ITEMS))
path = lambda v, t: f"{W}/wav/{v}-{hashlib.sha1(t.encode()).hexdigest()[:14]}.wav"
def spoken(t):
    for a, b in SPOKEN: t = t.replace(a, b)
    t = t[0].upper() + t[1:] if t[0].isalpha() else t
    return t if t[-1] in '?!.' else t + '.'
def norm(t):
    t = unicodedata.normalize('NFD', spoken(t).lower().replace('9-1-1', 'nueve uno uno').replace('911', 'nueve uno uno')); return re.sub(r'[^a-z0-9]+', ' ', ''.join(c for c in t if not unicodedata.combining(c))).strip()
def trim(x, r):
    n = r // 100; e = np.sqrt([np.mean(x[i:i + n] ** 2) + 1e-12 for i in range(0, len(x) - n, n)]); on = np.where(e > max(e.max() * .02, 1e-3))[0]
    if not len(on): return x
    return x[max(0, on[0] * n - r // 25): min(len(x), (on[-1] + 1) * n + r // 8)]

def gen_part(items):
    import sherpa_onnx as s; m = TTS + '/'
    tts = s.OfflineTts(s.OfflineTtsConfig(model=s.OfflineTtsModelConfig(num_threads=1, supertonic=s.OfflineTtsSupertonicModelConfig(duration_predictor=m + 'duration_predictor.onnx', text_encoder=m + 'text_encoder.onnx', vector_estimator=m + 'vector_estimator.onnx', vocoder=m + 'vocoder.onnx', tts_json=m + 'tts.json', unicode_indexer=m + 'unicode_indexer.bin', voice_style=m + 'voice.bin'))))
    for v, t, take in items:
        g = s.GenerationConfig(); g.sid = v; g.num_steps = 8 + 2 * min(take, 4); g.speed = [.96, .92, .88, 1.0, .84][take % 5]; g.extra = {'lang': 'es'}
        o = tts.generate(spoken(t), g); x = trim(np.array(o.samples, dtype=np.float32), o.sample_rate); f = path(v, t)
        if take: f = f.replace('.wav', f'.t{take}.wav')
        sf.write(f + '.tmp', x, o.sample_rate, format='WAV'); os.replace(f + '.tmp', f)
def spread(fn, items, n=4):
    with ProcessPoolExecutor(n) as ex: return list(ex.map(fn, [items[i::n] for i in range(n)]))

def load16(f):
    x, r = sf.read(f, dtype='float32'); k = int(len(x) * 16000 / r); return np.interp(np.arange(k) * r / 16000, np.arange(len(x)), np.convolve(x, np.ones(3) / 3, 'same')).astype(np.float32)
sound = lambda t: norm(t).replace(' ', '').replace('ch', 'C').replace('h', '').replace('C', 'ch').replace('v', 'b').replace('z', 's')
def check_part(files):
    """Transcribe clips several at a time, then recheck alone any that did not match."""
    from faster_whisper import WhisperModel; m = WhisperModel(ASR, device='cpu', compute_type='int8', cpu_threads=1); out = {}
    hear = lambda y: ' '.join(s.text for s in m.transcribe(y, language='es', beam_size=1, temperature=0, condition_on_previous_text=False, without_timestamps=True)[0]).strip()
    gap = np.zeros(11000, np.float32); batch, size = [], 0
    def flush():
        h = hear(np.concatenate([gap] + [z for _, _, y in batch for z in (y, gap)])); b = sound(h) if h else ''; exp = [sound(t) for _, t, _ in batch]; a = ''.join(exp); hit = np.zeros(len(a) + 1)
        for i, j, n in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks(): hit[i:i + n] = 1
        o = 0
        for (f, t, y), e in zip(batch, exp):
            q = hit[o:o + len(e)].mean(); o += len(e)
            if q > .97: out[os.path.basename(f)] = [round(float(q), 3), '(batch)']; continue
            h1 = hear(np.concatenate([gap, y, gap])); out[os.path.basename(f)] = [round(difflib.SequenceMatcher(None, e, sound(h1) if h1 else '', autojunk=False).ratio(), 3), h1]
    for f, t in files:
        y = load16(f)
        if batch and size + len(y) + 11000 > 24 * 16000: flush(); batch, size = [], 0
        batch.append((f, t, y)); size += len(y) + 11000
    if batch: flush()
    return out

def scores(): return json.load(open(SCORES)) if os.path.exists(SCORES) else {}
def takes(v, t): b = path(v, t); return [f for f in [b] + [b.replace('.wav', f'.t{k}.wav') for k in range(1, 9)] if os.path.exists(f)]
def best(v, t, sc): return max(takes(v, t), key=lambda f: sc.get(os.path.basename(f), [0])[0])
GOOD = .93
if __name__ == '__main__':
    cmd = sys.argv[1]; sc = scores()
    if cmd == 'gen':
        todo = []
        for v, t in ITEMS:
            k = takes(v, t)
            if not k: todo.append((v, t, 0))
            elif sc and max(sc.get(os.path.basename(f), [0])[0] for f in k) < GOOD and len(k) < 5: todo.append((v, t, len(k)))
        print('to record', len(todo)); spread(gen_part, todo)
    if cmd == 'check':
        todo = [(f, t) for v, t in ITEMS for f in takes(v, t) if os.path.basename(f) not in sc]; print('to check', len(todo))
        for k in range(0, len(todo), 600):
            for o in spread(check_part, todo[k:k + 600]): sc.update(o)
            json.dump(sc, open(SCORES, 'w'), ensure_ascii=False)
        low = sorted((sc[os.path.basename(best(v, t, sc))][0], v, t, sc[os.path.basename(best(v, t, sc))][1]) for v, t in ITEMS); low = [l for l in low if l[0] < GOOD]
        print('below', GOOD, len(low)); [print(*l, sep=' | ') for l in low[:int(sys.argv[2]) if len(sys.argv) > 2 else 60]]
    if cmd == 'pack':
        out = os.path.abspath(HERE + '/../../audio'); os.makedirs(out, exist_ok=True); index = {}
        def mp3(it):
            x, r = sf.read(best(*it, sc), dtype='float32'); loud = x[np.abs(x) > np.abs(x).max() * .05]; x = x * min(.1 / np.sqrt(np.mean(loud ** 2)), .9 / np.abs(x).max())
            return subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(r), '-ac', '1', '-i', '-', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '40k', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], input=x.astype('<f4').tobytes(), capture_output=True, check=True).stdout
        with ThreadPoolExecutor(4) as ex: clips = dict(zip(ITEMS, ex.map(mp3, ITEMS)))
        for p, ts in LINES.items():
            b = b''; index[p] = {}
            for t in ts: c = clips[(VOICE[p], t)]; index[p][t] = [len(b), len(c)]; b += c
            open(f'{out}/{p}.mp3', 'wb').write(b); print(p, len(ts), len(b))
        json.dump(index, open(out + '/index.json', 'w'), ensure_ascii=False, separators=(',', ':'))
