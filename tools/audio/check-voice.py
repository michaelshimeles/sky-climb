"""Listens to every line by machine: length, loudness, peaks, silence, and what a speech recogniser hears compared with the text.

  /tmp/skyaudio/venv/bin/python tools/audio/check-voice.py [--hear] [--only=id,id]      --hear needs faster-whisper and takes a few minutes
"""
import json, re, sys
import numpy as np
import pyloudnorm
import soundfile as sf
from scipy.signal import resample_poly

only = next((a[7:].split(',') for a in sys.argv if a.startswith('--only=')), None)
lines = [l for l in json.load(open('src/audio/lines.json')) if not only or l['id'] in only]
lengths = json.load(open('src/audio/voice.json'))
hear = '--hear' in sys.argv
if hear:
    from faster_whisper import WhisperModel
    model = WhisperModel('small.en', device='cpu', compute_type='int8', cpu_threads=6)
SMALL = {'nine': '9', 'eight': '8', 'one': '1', 'two': '2', 'three': '3', 'five': '5', 'ok': 'okay'}
words = lambda s: [SMALL.get(w, w) for w in re.sub(r"[^a-z0-9 ]", '', s.lower().replace('-', ' ').replace("'", '')).split()]


def distance(a, b):
    d = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        p, d[0] = d[0], i
        for j, y in enumerate(b, 1):
            p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (x != y))
    return d[-1]


bad, total, wrong, count = 0, 0.0, 0, 0
for l in lines:
    x, sr = sf.read(f"public/audio/voice/{l['id']}.mp3")
    sec, lufs = len(x) / sr, pyloudnorm.Meter(sr).integrated_loudness(x)
    peak = 20 * np.log10(np.abs(resample_poly(x, 4, 1)).max())
    n = sr // 50
    level = np.sqrt((x[: len(x) // n * n].reshape(-1, n) ** 2).mean(1))
    loud = np.flatnonzero(level > level.max() * 0.01)
    lead, tail = loud[0] / 50, (len(level) - 1 - loud[-1]) / 50
    gap = max((np.diff(loud) - 1).max() / 50, 0)
    flags = []
    if not 2 <= sec <= 14: flags.append('length')
    if abs(lufs + 18) > 0.7: flags.append('loudness')
    if peak > -0.8: flags.append('peak')
    if lead > 0.15 or tail > 0.8 or gap > 1.3: flags.append('silence')
    if abs(sec - lengths[l['id']]) > 0.2: flags.append('index')
    rate = len(l['text'].split()) / sec
    if not 1.5 <= rate <= 3.6: flags.append('pace')
    said = ''
    if hear:
        s, _ = model.transcribe(resample_poly(x, 2, 3).astype(np.float32), beam_size=4, language='en')
        said = ' '.join(p.text.strip() for p in s)
        a, b = words(l['text']), words(said)
        e = distance(a, b)
        wrong += e; count += len(a)
        if e: flags.append(f'heard({e}): {said}')
    total += sec
    bad += bool([f for f in flags if not f.startswith('heard')])
    print(f"{l['id']:20s} {sec:5.2f}s {lufs:6.1f} LUFS peak {peak:5.1f} lead {lead:.2f} tail {tail:.2f} gap {gap:.2f} {rate:.1f} w/s  {' '.join(flags)}", flush=True)
print(f'{len(lines)} lines, {total:.0f}s, {bad} with problems' + (f', word errors {wrong}/{count}' if hear else ''))
