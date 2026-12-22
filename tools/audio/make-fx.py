"""Builds the sound effects: layers CC0 recordings and synthesised parts, then packs them into public/audio/fx.bin with src/audio/fx.json.

Sources, all CC0, unpacked under /tmp/skyaudio/kenney (see docs/credits/audio.md for the links):
  impact/    Kenney, Impact Sounds        rpg/   Kenney, 50 RPG sound effects        fantozzi/   Fantozzi's footsteps

  /tmp/skyaudio/venv/bin/python tools/audio/make-fx.py [--wav]      --wav also writes every clip to /tmp/skyaudio/fx for listening
"""
import glob, json, os, sys
import lameenc
import numpy as np
import soundfile as sf
from scipy.signal import butter, lfilter, resample_poly, sosfilt

WORK = os.environ.get('SKY_AUDIO_WORK', '/tmp/skyaudio')
SR = 44100
K = f'{WORK}/kenney/impact/addons/kenney impact sounds/'
R = f'{WORK}/kenney/rpg/OGG/'
F = f'{WORK}/kenney/fantozzi/x/Fantozzi-footsteps/ogg/Fantozzi-'
rng = np.random.default_rng(11)


def load(path, rate=1.0):
    x, sr = sf.read(path + '.ogg')
    x = x if x.ndim == 1 else x.mean(1)
    if sr != SR:
        x = resample_poly(x, 147, 160)
    x = x / np.abs(x).max()
    on = np.flatnonzero(np.abs(x) > 0.02)[0]
    x = x[max(0, on - 40):].copy()
    if rate != 1:
        x = np.interp(np.arange(0, len(x) - 1, rate), np.arange(len(x)), x)
    f = min(len(x) // 3, 900)  # several recordings stop dead, which clicks once they are layered
    x[-f:] *= np.linspace(1, 0, f)
    return x


def band(x, lo=None, hi=None, order=2):
    if lo: x = sosfilt(butter(order, lo, 'high', fs=SR, output='sos'), x)
    if hi: x = sosfilt(butter(order, hi, 'low', fs=SR, output='sos'), x)
    return x


def mix(*parts):
    """Each part is (samples, gain in dB, delay in ms)."""
    n = max(len(x) + int(d * SR / 1000) for x, _, d in parts)
    y = np.zeros(n)
    for x, g, d in parts:
        o = int(d * SR / 1000)
        y[o:o + len(x)] += x * 10 ** (g / 20)
    return y


def loud(x):
    """Loudness of a short sound: the highest 60 ms RMS after a gentle ear weighting."""
    w = band(x, 180) + 0.35 * band(x, 1800)
    n = int(0.06 * SR)
    return 20 * np.log10(np.sqrt(np.convolve(np.pad(w, n) ** 2, np.ones(n) / n, 'same').max()) + 1e-9)


def done(x, level, tail=0.03, peak=0.89):
    """Evens out the loudness, softly rounds off peaks, fades the end."""
    x = x * 10 ** ((level - loud(x)) / 20)
    x = np.where(np.abs(x) > 0.5, np.sign(x) * (0.5 + (peak - 0.5) * np.tanh((np.abs(x) - 0.5) / (peak - 0.5))), x)
    keep = np.flatnonzero(np.abs(x) > np.abs(x).max() * 0.004)[-1] + 1
    x = x[:keep].copy()
    f = min(len(x) // 2, int(tail * SR))
    x[-f:] *= np.cos(np.linspace(0, np.pi / 2, f)) ** 2
    x[:16] *= np.linspace(0, 1, 16)
    return x


def modes(freqs, amps, decays, seconds, bend=0.0):
    t = np.arange(int(seconds * SR)) / SR
    return sum(a * np.sin(2 * np.pi * f * (t + bend * (np.exp(-t / 0.03) - 1) * -0.03) + rng.uniform(0, 6)) * np.exp(-t / d) for f, a, d in zip(freqs, amps, decays))


def breath(seconds, shape, formants, noise_hi=6500):
    """Air through a throat: noise in a few wide resonances, never a voice."""
    n = int(seconds * SR)
    src = rng.standard_normal(n + 2000)
    y = np.zeros(n)
    for f, g, q in formants:
        w = 2 * np.pi * f / SR
        r = np.exp(-np.pi * f / q / SR)
        y += g * lfilter([1 - r], [1, -2 * r * np.cos(w), r * r], src)[2000:]
    t = np.linspace(0, 1, n)
    env = np.interp(t, *zip(*shape))
    env = np.convolve(np.pad(env, 400, mode='edge'), np.hanning(801) / np.hanning(801).sum(), 'valid')
    flutter = 1 + 0.18 * np.interp(np.arange(n), np.arange(0, n + 900, 900), rng.standard_normal(n // 900 + 2 if n % 900 else n // 900 + 1)[: len(np.arange(0, n + 900, 900))])
    return band(y * env * flutter, 260, noise_hi)


def springs(k):
    """An old bed: a few loose coils ringing against each other, a wobble that slows down, a wooden frame and a squeak."""
    n = int(1.15 * SR)
    t = np.arange(n) / SR
    base = [148, 171, 159, 184][k]
    wob = 0.10 * np.sin(2 * np.pi * (10.5 * t - 2.2 * t * t)) * np.exp(-t / 0.42)
    y = np.zeros(n)
    for i in range(16):
        f = base * (1 + i * 0.83 + 0.045 * i * i) * rng.uniform(0.97, 1.03)
        ph = 2 * np.pi * np.cumsum(f * (1 + wob * (0.5 + 0.06 * i) + 0.05 * np.exp(-t / 0.05))) / SR
        am = 1 + 0.8 * np.sin(2 * np.pi * (10.5 * t - 2.2 * t * t) + i)
        y += np.sin(ph + rng.uniform(0, 6)) * am * np.exp(-t / (0.36 / (1 + i * 0.09))) / (1 + i * 0.42)
    y = y / np.abs(y).max()
    sq = np.zeros(n)
    for at, f0, up in ((0.10, 1250, 380), (0.31, 1080, 260), (0.52, 980, 160)):
        m = int(0.075 * SR)
        o = int((at + rng.uniform(-.02, .02)) * SR)
        u = np.linspace(0, 1, m)
        saw = np.sign(np.sin(2 * np.pi * np.cumsum(f0 * rng.uniform(.93, 1.07) + up * np.sin(np.pi * u)) / SR)) * np.sin(np.pi * u) ** 2
        sq[o:o + m] += band(saw, 900, 3600) * np.exp(-at * 2)
    return mix((band(y, 110, 5200), 0, 6), (sq, -19, 0), (load(K + f'impact_soft_heavy_00{k}'), -5, 0), (load(R + 'cloth1'), -10, 0), (load(R + f'creak{1 + k % 3}'), -20, 60))


def string(f, seconds, bright=0.5, damp=0.996):
    n = int(seconds * SR)
    p = SR / f
    d = int(p)
    b = band(rng.uniform(-1, 1, d), None, 1500 + 6000 * bright, 1)
    y = np.zeros(n)
    y[:d] = b
    frac = p - d
    for i in range(d + 1, n):
        y[i] += damp * ((1 - frac) * (0.5 * (y[i - d] + y[i - d - 1])) + frac * y[i - d - 1])
    return y / np.abs(y).max()


C = {}
def add(name, clips, level, **kw):
    for i, x in enumerate(clips):
        C[f'{name}-{i}'] = done(x, level, **kw)


o5 = range(5)
shoe = [R + f'footstep0{i}' for i in (0, 1, 2, 3, 7)]
sand = [F + f'Sand{s}' for s in ('L1', 'L2', 'R1', 'R2', 'R3')]
stone = [F + f'Stone{s}' for s in ('L1', 'L2', 'L3', 'R1', 'R3')]
kn = lambda n, i: K + f'{n}_00{i % 5}'

STEP = -21
add('wood', [mix((load(kn('footstep_wood', i)), 0, 0), (band(load(shoe[i]), 350, 5000), -9, 2), (load(kn('impact_wood_light', i), 0.8), -14, 0)) for i in o5], STEP)
add('metal', [mix((load(kn('footstep_concrete', i)), -4, 0), (band(load(kn('impact_plate_light', i), 0.72), 170, 4200), -11, 0), (band(load(kn('impact_tin_medium', i), 0.8), 150, 5000), -7, 3), (band(load(shoe[i]), 700, 5000), -15, 4)) for i in o5], STEP)
add('stone', [mix((load(stone[i]), -4, 0), (load(kn('footstep_concrete', i)), -5, 0)) for i in o5], STEP)
add('cloth', [mix((load(kn('footstep_carpet', i)), 0, 0), (band(load(kn('impact_soft_medium', i)), 60, 900), -5, 0), (band(load(R + f'cloth{1 + i % 4}', 1.2), 250, 4500), -19, 10)) for i in o5], STEP - 2)
add('dirt', [mix((band(load(sand[i]), 90, 6500), -4, 0), (band(load(kn('footstep_carpet', i), 0.8), 50, 900), -5, 0)) for i in o5], STEP)
add('grass', [mix((load(kn('footstep_grass', i)), -5, 0), (band(load(sand[i], 0.85), 900, 7500), -10, 6), (band(load(R + f'bookFlip{1 + i % 3}', 1.3), 1200, 7000), -20, 0)) for i in o5], STEP - 1)
add('glass', [mix((load(kn('footstep_concrete', i), 1.15), -3, 0), (load(kn('impact_glass_light', i), 0.8), -13, 0), (band(load(kn('impact_glass_medium', i), 0.9), 300, 5000), -15, 2)) for i in o5], STEP - 1)
add('plastic', [mix((load(kn('impact_generic_light', i), 0.9), 0, 0), (band(load(kn('impact_wood_light', i), 1.35), 250, 4000), -8, 0), (band(load(shoe[i]), 800, 5000), -17, 3)) for i in o5], STEP - 1)
add('snow', [mix((load(kn('footstep_snow', i)), 0, 0), (band(load(sand[i], 0.7), 400, 5000), -16, 12)) for i in o5], STEP)
ping = lambda i: modes(np.array([1, 2.32, 3.9, 5.1]) * [1568, 1760, 1976, 2349, 1865][i], [1, .5, .3, .15], [.5, .3, .18, .1], 0.8)
add('crystal', [mix((load(kn('footstep_concrete', i), 1.1), -4, 0), (load(kn('impact_glass_light', i), 1.05), -14, 0), (ping(i) / 2, -17, 0)) for i in o5], STEP - 1)

# The coat: soft folds with a little waxed crackle on top.
crackle = lambda k: band(load(R + f'beltHandle{1 + k % 2}', 0.9), 1800, 7000)
add('coat', [mix((band(load(R + f'cloth{1 + i}', 0.95 + 0.06 * i), 140, 6000), 0, 0), (crackle(i), -22, 15)) for i in range(4)], -29, tail=0.08)
add('flap', [mix((band(load(R + 'cloth1', 1.25), 160, 6000), 0, 0), (band(load(R + 'cloth2', 1.1), 160, 6000), -2, 90), (crackle(i), -20, 30 + 40 * i)) for i in range(3)], -26, tail=0.1)
add('grab', [mix((band(load(kn('impact_punch_medium', i), 1.25), 140, 3800), -3, 0), (load(kn('impact_generic_light', i), 0.85), -6, 4), (band(load(R + 'handleSmallLeather' + ('2' if i % 2 else '')), 300, 6000), -14, 10)) for i in range(4)], -22)
add('haul', [mix((band(load(R + f'cloth{1 + i}', 0.8), 120, 4500), 0, 0), (band(load(R + 'dropLeather', 0.9 + 0.1 * i), 150, 4000), -7, 240), (band(load(kn('footstep_carpet', i), 0.9), 60, 1500), -3, 430)) for i in range(3)], -25, tail=0.1)
add('thud', [mix((load(kn('impact_soft_heavy', i)), 0, 0), (band(load(kn('impact_punch_medium', i), 0.9), 70, 2500), -7, 0), (band(load(R + f'cloth{1 + i}', 0.9), 200, 5000), -13, 20)) for i in range(4)], -19)
sub = lambda f: modes([f, f * 1.52], [1, .3], [.16, .09], 0.6, bend=2.2)
add('crash', [mix((load(kn('impact_punch_heavy', i), 0.82), 0, 0), (load(kn('impact_soft_heavy', i), 0.7), -1, 6), (band(load(kn('impact_mining', i), 0.8), 50, 1800), -8, 0), (sub(52 + 3 * i), -7, 0), (band(load(R + 'dropLeather', 0.8), 150, 4500), -9, 130), (band(load(R + 'cloth1', 0.8), 200, 4500), -13, 170)) for i in range(3)], -13, tail=0.12)
add('roll', [mix((band(load(R + 'cloth1', 0.85), 140, 5000), -2, 0), (load(kn('impact_soft_medium', i), 0.9), -5, 20), (band(load(kn('footstep_carpet', i)), 60, 1500), -6, 170), (load(kn('impact_soft_medium', i + 1), 0.8), -6, 300), (band(load(R + 'cloth3'), 140, 5000), -4, 330), (crackle(i), -24, 100)) for i in range(3)], -22, tail=0.1)
add('spring', [springs(i) for i in range(4)], -19, tail=0.2)

A, B = [(620, .5, 4), (1350, 1, 5), (2600, .55, 5), (4100, .2, 4)], [(480, .8, 4), (1050, 1, 4), (2300, .35, 5)]
add('puff', [breath(0.20 + 0.03 * i, [(0, 0), (.12, 1), (.35, .5), (1, 0)], A if i % 2 else B) for i in range(4)], -34, tail=0.05)
add('gasp', [mix((breath(0.42, [(0, 0), (.06, 1), (.3, .45), (1, 0)], B), 0, 30), (breath(0.55, [(0, 0), (.6, .8), (.85, 1), (1, 0)], A), -5, 640)) for i in range(2)], -28, tail=0.05)

add('hover', [mix((load(kn('impact_wood_light', i), 1.6), 0, 0)) for i in range(3)], -36, tail=0.02)
add('click', [mix((load(R + 'bookPlace1', 1.2), -4, 0), (string(587.3, 0.7, 0.3, 0.990), -8, 4))], -25, tail=0.2)
add('join', [mix((string(293.7, 1.6, 0.4), 0, 0), (string(440.0, 1.5, 0.4), -1, 150), (string(659.3, 1.6, 0.4), -1, 300))], -24, tail=0.4)

os.makedirs('public/audio', exist_ok=True)
pack, index = b'', {}
for name, x in C.items():
    e = lameenc.Encoder()
    e.set_bit_rate(80), e.set_in_sample_rate(SR), e.set_channels(1), e.set_quality(2), e.silence()
    data = bytes(e.encode((np.clip(np.concatenate([x, np.zeros(1500)]), -1, 1) * 32767).astype('<i2').tobytes()) + e.flush())
    index[name] = [len(pack), len(data)]
    pack += data
    if '--wav' in sys.argv:
        os.makedirs(f'{WORK}/fx', exist_ok=True)
        sf.write(f'{WORK}/fx/{name}.wav', x, SR)
open('public/audio/fx.bin', 'wb').write(pack)
json.dump(index, open('src/audio/fx.json', 'w'))
print(len(C), 'clips', round(len(pack) / 1024), 'kB')
