"""Makes the British-voice MP3s with the free Kokoro voice (bf_emma).
Usage: python tools/make_audio.py MODEL.onnx VOICES.bin [part parts]
Clips are kept in clips/ and packed into audio/weekN.bin, one file for each week.
Only missing clips are made. Without MODEL it only packs the clips again."""
import hashlib, json, os, pathlib, re, subprocess, sys
root = pathlib.Path(__file__).resolve().parent.parent
weeks = json.loads((root/'content/lessons.json').read_text(encoding='utf8'))
say = {}      # text shown on the page -> speed
uses = {}     # week -> the texts it needs
def add(t, speed=0.9): say.setdefault(t, speed); uses[now].setdefault(t)
def reading(t):
    add(t, 0.88); words.update(re.findall(r"[a-z]+(?:['-][a-z]+)*", t.lower()))
for w in weeks:
    now, words = w['week'], set(); uses[now] = {}
    for d in w['days']:
        for s in d['text']: reading(s)
        for q in d['questions']:
            add(q['q'])
            for o in q['options']: add(o)
    for v in w['words']:
        add(v['word'], 0.8); add(v['riddle']); add(v['example'])
    for s in w['build'] + w['story']['steps'] + w['story']['extra']: add(s)
    for e in w['emails']:
        for s in e.get('letter', []): add(s)
        if 'task' in e: add(e['task'])
        for s in e['points']: add(s)
        for line in e['answer']:
            for s in line: reading(s)
    for x in sorted(words): add(x, 0.8)
def name(t): return hashlib.sha1(t.encode()).hexdigest()[:12]
def spoken(t):
    t = re.sub(r'RM(\d+)', r'\1 ringgit', t)
    t = re.sub(r'["“”]', '', t).strip()
    if t == 'a': return 'ay'
    if t == 'i': return 'I'
    return t if re.search(r'[.!?,]$', t) else t + '.'
out = root/'clips'; out.mkdir(exist_ok=True)
def pack():
    (root/'audio').mkdir(exist_ok=True); index = {}
    for w, texts in uses.items():
        data, index[w] = bytearray(), {}
        for t in texts:
            f = out/(name(t) + '.mp3')
            if not f.exists(): print('no clip yet:', t); continue
            b = f.read_bytes(); index[w][t] = [len(data), len(b)]; data += b
        (root/f'audio/week{w}.bin').write_bytes(data)
    (root/'content/audio.json').write_text(json.dumps(index, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
if len(sys.argv) < 3: pack(); print(len(say), 'clips packed'); sys.exit()
part, parts = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (0, 1)
import numpy as np, onnxruntime as ort
from kokoro_onnx import Kokoro
o = ort.SessionOptions(); o.intra_op_num_threads = max(1, os.cpu_count() // parts)
k = Kokoro.from_session(ort.InferenceSession(sys.argv[1], o, providers=['CPUExecutionProvider']), sys.argv[2])
for i, (t, sp) in enumerate(sorted(say.items())):
    f = out/(name(t) + '.mp3')
    if i % parts != part or f.exists(): continue
    a, sr = k.create(spoken(t), voice='bf_emma', speed=sp, lang='en-gb')
    a = np.concatenate([np.zeros(int(sr*.05)), a, np.zeros(int(sr*.15))]).astype('float32')
    tmp = str(f) + '.tmp'
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(sr),'-ac','1','-i','-','-af','loudnorm=I=-18:TP=-2','-ar','24000','-b:a','40k','-f','mp3',tmp], input=a.tobytes(), check=True)
    os.replace(tmp, f)
if parts == 1: pack()
