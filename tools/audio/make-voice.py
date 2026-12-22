"""Speaks src/audio/lines.json with Kokoro-82M (Apache 2.0) and writes small mp3 files to public/audio/voice.

Set up once, outside the repository:
  mkdir -p /tmp/skyaudio/model && cd /tmp/skyaudio && uv venv --python 3.12 venv
  uv pip install --python venv/bin/python kokoro-onnx soundfile numpy scipy lameenc pyloudnorm
  # kokoro-v1.0.onnx and voices-v1.0.bin go into model/, from github.com/thewh1teagle/kokoro-onnx, release model-files-v1.0

Run from the repository root:
  /tmp/skyaudio/venv/bin/python tools/audio/make-voice.py [--only=start,fall-s-1] [--threads=4]

Raw speech is cached in /tmp/skyaudio/raw by text, so changing the processing takes seconds and a changed line is the only one spoken again.
"""
import hashlib, json, os, sys
import lameenc
import numpy as np
import pyloudnorm
import soundfile as sf
from scipy.signal import butter, fftconvolve, lfilter, resample_poly, sosfilt

WORK = os.environ.get('SKY_AUDIO_WORK', '/tmp/skyaudio')
VOICE = {'bm_george': 0.6, 'bm_fable': 0.4}  # one old storyteller made of two
SPEED = 0.83
SR = 24000
LUFS = -18.0
PEAK = 10 ** (-2.2 / 20)
KBPS = 48

opt = lambda k, d=None: next((a.split('=', 1)[1] for a in sys.argv[1:] if a.startswith(f'--{k}=')), d)
only = opt('only')
lines = json.load(open('src/audio/lines.json'))
wanted = [l for l in lines if not only or any(l['id'].startswith(o) for o in only.split(','))]
kokoro = None


def speak(line):
    """Raw speech for a line, from the cache when it has been spoken before. `say` respells words the model gets wrong."""
    global kokoro
    text = line.get('say', line['text'])
    key = hashlib.sha1(json.dumps([text, VOICE, SPEED, line.get('take', 0)]).encode()).hexdigest()[:16]
    path = f'{WORK}/raw/{key}.wav'
    if not os.path.exists(path):
        if kokoro is None:
            import onnxruntime as ort
            from kokoro_onnx import Kokoro
            so = ort.SessionOptions()
            so.intra_op_num_threads = int(opt('threads', '4'))
            kokoro = Kokoro.from_session(ort.InferenceSession(f'{WORK}/model/kokoro-v1.0.onnx', so, providers=['CPUExecutionProvider']), f'{WORK}/model/voices-v1.0.bin')
        os.makedirs(f'{WORK}/raw', exist_ok=True)
        style = sum(kokoro.voices[n] * a for n, a in VOICE.items())
        x, sr = kokoro.create(text, voice=style, speed=SPEED - 0.02 * line.get('take', 0), lang='en-gb')
        assert sr == SR
        sf.write(path, x, sr)
    return sf.read(path)[0]


def quiet_runs(x, floor_db=-42):
    """Start and end samples of the silences, relative to the loudest speech."""
    n = SR // 100
    level = np.sqrt(np.convolve(x ** 2, np.ones(n) / n, 'same'))
    q = level < level.max() * 10 ** (floor_db / 20)
    edges = np.flatnonzero(np.diff(np.concatenate(([0], q.astype(int), [0]))))
    return list(zip(edges[::2], edges[1::2]))


def pace(x):
    """Trims the ends and lets the pauses between sentences breathe a little longer than the model does."""
    runs = quiet_runs(x)
    start = max(0, (runs[0][1] if runs and runs[0][0] == 0 else 0) - int(0.03 * SR))
    end = min(len(x), (runs[-1][0] if runs and runs[-1][1] >= len(x) - 1 else len(x)) + int(0.12 * SR))
    out, at = [], start
    for a, b in runs:
        if a <= start or b >= end or b - a < 0.2 * SR:
            continue
        mid = (a + b) // 2
        out += [x[at:mid], np.zeros(int(min(0.42, 0.1 + 0.6 * (b - a) / SR) * SR))]
        at = mid
    out.append(x[at:end])
    y = np.concatenate(out)
    f = int(0.012 * SR)
    y[:f] *= np.linspace(0, 1, f)
    y[-f:] *= np.linspace(1, 0, f)
    return y


def peaking(x, f, db, q):
    a, w = 10 ** (db / 40), 2 * np.pi * f / SR
    al = np.sin(w) / (2 * q)
    b = np.array([1 + al * a, -2 * np.cos(w), 1 - al * a])
    d = np.array([1 + al / a, -2 * np.cos(w), 1 - al / a])
    return lfilter(b / d[0], d / d[0], x)


def compress(x, threshold=-26.0, ratio=2.4, attack=0.008, release=0.14):
    env, g, a, r = 0.0, np.empty(len(x)), np.exp(-1 / (attack * SR)), np.exp(-1 / (release * SR))
    p = np.sqrt(np.convolve(x ** 2, np.ones(120) / 120, 'same'))
    for i, v in enumerate(p):
        env = v + (env - v) * (a if v > env else r)
        g[i] = env
    db = 20 * np.log10(g + 1e-9)
    return x * 10 ** (-np.maximum(0, db - threshold) * (1 - 1 / ratio) / 20)


def room(x):
    """A small wooden room: a few early reflections and a quarter of a second of soft tail."""
    rng = np.random.default_rng(7)
    n = int(0.34 * SR)
    t = np.arange(n) / SR
    ir = rng.standard_normal(n) * np.exp(-t / 0.055) * 0.05
    ir = sosfilt(butter(2, [250, 3800], 'band', fs=SR, output='sos'), ir)
    for ms, g in ((7.3, .30), (11.9, -.22), (17.1, .19), (23.8, -.13), (31.0, .1), (41.7, -.07)):
        ir[int(ms / 1000 * SR)] += g * 0.6
    ir[: int(0.004 * SR)] = 0
    wet = fftconvolve(np.concatenate([x, np.zeros(n)]), ir)[: len(x) + n]
    wet = sosfilt(butter(1, 3200, fs=SR, output='sos'), wet)
    y = np.concatenate([x, np.zeros(n)])
    k = 10 ** (-13 / 20) * np.sqrt((x ** 2).mean() / max(1e-12, (wet[: len(x)] ** 2).mean()))
    return y + wet * k


def limit(x):
    """Look-ahead peak limiter, measured at four times the sample rate."""
    over = np.abs(resample_poly(x, 4, 1)).reshape(-1, 4).max(1)[: len(x)]
    need = np.minimum(1, PEAK / np.maximum(over, 1e-9))
    w = int(0.004 * SR)
    low = np.array([need[max(0, i - w): i + w + 1].min() for i in range(len(need))]) if need.min() < 1 else need
    k = np.hanning(2 * w + 1)
    return x * np.convolve(np.pad(low, w, mode='edge'), k / k.sum(), 'valid')


def finish(x):
    x = pace(x)
    x = sosfilt(butter(2, 70, 'high', fs=SR, output='sos'), x)
    x = peaking(x, 190, -3.0, 0.8)
    x = peaking(x, 3000, 3.0, 0.7)
    x = compress(x / np.abs(x).max() * 0.5)
    x = room(x)
    x = x[: quiet_runs(x, -38)[-1][0] + int(0.35 * SR)] if quiet_runs(x, -38) and quiet_runs(x, -38)[-1][1] >= len(x) - 1 else x
    x[-1200:] *= np.linspace(1, 0, 1200)
    meter = pyloudnorm.Meter(SR)
    for _ in range(6):
        x = limit(x * 10 ** ((LUFS - meter.integrated_loudness(x)) / 20))
    return x


def mp3(x):
    e = lameenc.Encoder()
    e.set_bit_rate(KBPS), e.set_in_sample_rate(SR), e.set_channels(1), e.set_quality(2)
    e.silence()
    return bytes(e.encode((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes()) + e.flush())


os.makedirs('public/audio/voice', exist_ok=True)
index = 'src/audio/voice.json'
have = json.load(open(index)) if os.path.exists(index) else {}
ids = [l['id'] for l in lines]
for i, line in enumerate(wanted):
    x = finish(speak(line))
    data = mp3(x)
    open(f"public/audio/voice/{line['id']}.mp3", 'wb').write(data)
    have[line['id']] = round(len(x) / SR, 2)
    json.dump({k: have[k] for k in ids if k in have}, open(index, 'w'), indent=0)  # every time, so that a stopped run stays consistent
    print(f"{i + 1}/{len(wanted)} {line['id']:20s} {len(x) / SR:5.2f}s {len(data) / 1024:5.1f} kB", flush=True)
for f in os.listdir('public/audio/voice'):
    if f[:-4] not in ids:
        os.remove(f'public/audio/voice/{f}')
